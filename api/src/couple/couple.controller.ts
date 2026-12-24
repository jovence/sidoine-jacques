import { Body, Controller, Delete, Get, HttpCode, HttpException, Logger, Param, ParseUUIDPipe, Patch, Post, Put, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { GuestDto, LoginDto, VisibilityDto } from '../dto.js';
import { GuestsService } from '../guests.service.js';
import { Counter } from '../limit.js';
import { MessagesService } from '../messages.service.js';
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
  constructor(private readonly guests: GuestsService, private readonly messages: MessagesService) {}

  /** Everything the private page shows, in one call. */
  @Get('overview')
  async overview() {
    const [summary, guests, messages] = await Promise.all([this.guests.summary(), this.guests.list(), this.messages.all()]);
    return { summary, guests, messages };
  }

  @Post('guests') add(@Body() dto: GuestDto) { return this.guests.add(dto); }
  @Put('guests/:id') edit(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GuestDto) { return this.guests.edit(id, dto); }
  @Delete('guests/:id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) { return this.guests.remove(id); }
  @Get('guests/:id/history') history(@Param('id', ParseUUIDPipe) id: string) { return this.guests.history(id); }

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
