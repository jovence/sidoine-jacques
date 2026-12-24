import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { MessageDto, ReactionDto, RsvpDto } from './dto.js';
import { GuestsService } from './guests.service.js';
import { Limit } from './limit.js';
import { MessagesService } from './messages.service.js';

/** What the invitation itself uses. Nothing here ever gives back a phone number or someone's answer. */
@Controller()
export class PublicController {
  constructor(private readonly guests: GuestsService, private readonly messages: MessagesService) {}

  // The limits are wide because many phones on one mobile network can share an address.
  @Post('rsvp') @HttpCode(200) @Limit(40, 10)
  async rsvp(@Body() dto: RsvpDto) {
    if (!dto.website) await this.guests.answer(dto);
    return { ok: true };
  }

  @Get('messages')
  list() { return this.messages.visible(); }

  @Post('messages') @Limit(20, 10)
  async write(@Body() dto: MessageDto) {
    if (dto.website) return { id: null, name: dto.name, message: dto.message, created_at: new Date(), reactions: {} };
    return this.messages.add(dto);
  }

  @Put('messages/:id/reactions') @HttpCode(204) @Limit(200, 10)
  react(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ReactionDto) { return this.messages.react(id, dto); }
}
