import { Transform } from 'class-transformer';
import { ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export const CEREMONIES = ['trad', 'civil', 'church', 'party'] as const;
export type Ceremony = (typeof CEREMONIES)[number];
export const EMOJIS = ['❤️', '😍', '🙏', '🎉', '👏'];
export const PHONE = /^\+[1-9]\d{7,14}$/;

/** Trims, joins repeated spaces and drops control characters. Line breaks survive only where they are allowed. */
const clean = (lines = false) => Transform(({ value }) => {
  if (typeof value !== 'string') return value;
  const text = value.normalize('NFC').replace(/\r\n?/g, '\n');
  return (lines ? text.replace(/[^\P{C}\n\u200d]/gu, '').replace(/\n{3,}/g, '\n\n') : text.replace(/[^\P{C}\u200d]/gu, ' ').replace(/\s+/g, ' ')).trim();
});
const phone = () => Transform(({ value }) => (typeof value === 'string' ? value.replace(/[\s().-]/g, '') || null : value));

class Answer {
  @clean() @IsString() @Length(2, 80) name: string;
  @IsBoolean() attending: boolean;
  @IsArray() @ArrayUnique() @IsIn(CEREMONIES, { each: true }) ceremonies: Ceremony[];
  @IsInt() @Min(0) @Max(20) guests: number;
  @clean(true) @IsOptional() @IsString() @MaxLength(600) message?: string;
}

export class RsvpDto extends Answer {
  @phone() @Matches(PHONE) phone: string;
  @IsOptional() @IsIn(['fr', 'en']) lang?: 'fr' | 'en';
  /** Invisible on the page. Only robots fill it in. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

/** The couple can add someone who called, even without a number. */
export class GuestDto extends Answer {
  @phone() @ValidateIf((o: GuestDto) => o.phone != null) @Matches(PHONE) phone?: string | null;
}

export class MessageDto {
  @clean() @IsString() @Length(2, 80) name: string;
  @clean(true) @IsString() @Length(1, 600) message: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class ReactionDto {
  @IsIn(EMOJIS) emoji: string;
  @IsUUID() device: string;
  @IsBoolean() on: boolean;
}

export class VisibilityDto { @IsBoolean() hidden: boolean; }
export class LoginDto { @IsString() @Length(1, 200) password: string; }
