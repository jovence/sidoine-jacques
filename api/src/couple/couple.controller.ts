import { Body, Controller, Delete, Get, HttpCode, HttpException, Logger, Param, ParseUUIDPipe, Patch, Post, Put, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AcceptDto, DeclineDto, EditDto, GuestDto, LoginDto, ResendDto, VisibilityDto } from '../dto.js';
import { GuestsService } from '../guests.service.js';
import { Counter } from '../limit.js';
import { MessagesService } from '../messages.service.js';
import { NkulService } from '../nkul.service.js';
import { workbook } from './export.js';
import { CoupleGuard, Session } from './session.js';

const TRIES = 10, WINDOW = 15 * 60_000;

@Controller('couple')
export class LoginController {
  private readonly tries = new Counter();
  private readonly log = new Logger('Login');
  constructor(private readonly session: Session) {}

  /** Ten tries per address in fifteen minutes. A right password clears the count. */
  @Post('login') @HttpCode(204)
  login(@Body() { password }: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const from = req.ip ?? '';
    const wait = this.tries.hit(from, TRIES, WINDOW);
    if (wait) { res.setHeader('Retry-After', wait); throw new HttpException('Too many tries', 429); }
    if (!this.session.rightPassword(password)) {
      this.log.warn(`wrong password from ${from}`);
      throw new UnauthorizedException();
    }
    this.tries.forget(from);
    this.session.open(res);
  }

  @Post('logout') @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) { this.session.close(res); }
}

@Controller('couple') @UseGuards(CoupleGuard)
export class CoupleController {
  constructor(private readonly guests: GuestsService, private readonly messages: MessagesService, private readonly nkul: NkulService) {}

  /** Everything the private page shows, in one call. */
  @Get('overview')
  async overview() {
    const [summary, guests, messages] = await Promise.all([this.guests.summary(), this.guests.list(), this.messages.all()]);
    return { summary, guests, messages };
  }

  @Post('guests') add(@Body() dto: GuestDto) { return this.guests.add(dto); }
  @Put('guests/:id') edit(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EditDto) { return this.guests.edit(id, dto); }
  @Delete('guests/:id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) { return this.guests.remove(id); }
  @Get('guests/:id/history') history(@Param('id', ParseUUIDPipe) id: string) { return this.guests.history(id); }

  // The message is sent after the reply: the page never waits for WhatsApp.
  @Post('guests/:id/accept') @HttpCode(200)
  async accept(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AcceptDto) {
    const guest = await this.guests.decide(id, 'accepted', true, dto);
    this.nkul.kick();
    return guest;
  }

  @Post('guests/:id/decline') @HttpCode(200)
  async decline(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DeclineDto) {
    const guest = await this.guests.decide(id, 'declined', dto.notify !== false, dto);
    this.nkul.kick();
    return guest;
  }

  @Post('guests/:id/resend') @HttpCode(200)
  async resend(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ResendDto) {
    const guest = await this.guests.resend(id, dto);
    this.nkul.kick();
    return guest;
  }

  @Patch('messages/:id') @HttpCode(204) show(@Param('id', ParseUUIDPipe) id: string, @Body() { hidden }: VisibilityDto) { return this.messages.setHidden(id, hidden); }
  @Delete('messages/:id') @HttpCode(204) erase(@Param('id', ParseUUIDPipe) id: string) { return this.messages.remove(id); }

  @Get('guests.xlsx')
  async download(@Res() res: Response) {
    const file = await workbook(await this.guests.list());
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="invites-sidoine-jacques.xlsx"');
    res.end(file);
  }
}
