import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateBy, ValidateIf } from 'class-validator';

export const EMOJIS = ['❤️', '😍', '🙏', '🎉', '👏'];
export const PHONE = /^\+[1-9]\d{7,14}$/;

/** Trims, joins repeated spaces and drops control characters. Line breaks survive only where they are allowed. */
const clean = (lines = false) => Transform(({ value }) => {
  if (typeof value !== 'string') return value;
  const text = value.normalize('NFC').replace(/\r\n?/g, '\n');
  return (lines ? text.replace(/[^\P{C}\n\u200d]/gu, '').replace(/\n{3,}/g, '\n\n') : text.replace(/[^\P{C}\u200d]/gu, ' ').replace(/\s+/g, ' ')).trim();
});
const phone = () => Transform(({ value }) => (typeof value === 'string' ? value.replace(/[\s().-]/g, '') || null : value));

/** Length in code points, as PostgreSQL counts it: an emoji with a variation selector is two. */
const chars = (min: number, max: number) => ValidateBy({
  name: 'chars',
  validator: {
    validate: (v) => typeof v === 'string' && [...v].length >= min && [...v].length <= max,
    defaultMessage: (a) => `${a?.property} must be between ${min} and ${max} characters`,
  },
});

class Answer {
  @clean() @IsString() @chars(2, 80) name: string;
  @IsBoolean() attending: boolean;
  @IsInt() @Min(0) @Max(20) guests: number;
  @clean(true) @IsOptional() @IsString() @chars(0, 600) message?: string;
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

/** The guest's "updated_at" as the dashboard showed it, so that nobody decides on an answer they have not seen. */
const seen = () => (target: object, key: string) => {
  ValidateIf((_, v) => v !== undefined)(target, key);
  IsISO8601({ strict: true })(target, key);
};

export class EditDto extends GuestDto { @seen() seen?: string; }

export class MessageDto {
  @clean() @IsString() @chars(2, 80) name: string;
  @clean(true) @IsString() @chars(1, 600) message: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class ReactionDto {
  @IsIn(EMOJIS) emoji: string;
  @IsUUID() device: string;
  @IsBoolean() on: boolean;
}

/** The status the dashboard showed, so that one device cannot overrule another without knowing. */
export class ResendDto { @ValidateIf((_, v) => v !== undefined) @IsIn(['pending', 'accepted', 'declined']) expect?: 'pending' | 'accepted' | 'declined'; }

export class AcceptDto extends ResendDto { @seen() seen?: string; }

/** Declining tells the guest unless the couple say otherwise. */
export class DeclineDto extends AcceptDto { @ValidateIf((_, v) => v !== undefined) @IsBoolean() notify?: boolean; }

export class VisibilityDto { @IsBoolean() hidden: boolean; }
export class LoginDto { @IsString() @Length(1, 200) password: string; }
