// The WhatsApp messages sent after the couple decide. Reword them here; the text is written when the message first leaves.

export type Decision = 'accepted' | 'declined';
interface Facts { name: string; guests: number; site: string; }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const greet = (word: string, name: string) => (name ? `${word} ${name},` : `${word},`);

/** The guest chose this name: no link, mention, number or WhatsApp formatting goes out under the couple's number. */
const plain = (name: string) => {
  const text = name
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '') // invisible, and able to hide a link from what follows
    .replace(/[*_~`>]/g, '')
    .replace(/(https?:\/\/|www\.)\S*/gi, '')
    .replace(/([\p{L}\p{N}-]+\.)+(com|net|org|info|biz|io|co|me|ly|gl|gg|cc|tv|to|app|xyz|fr|cm|be|ca|ch|de|uk|us|eu|link|site|online|top|click|shop|store|live|club|vip|ru|cn)\b([/?#:]\S*)?/giu, '') // bare domains: evil.com, wa.me/…
    .replace(/[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+\/\S*/gu, '') // anything with a path: evil.example/gagner
    .replace(/@\S*/g, '')
    .replace(/\+?\p{Nd}([\s().-]*\p{Nd}){7,}/gu, '') // phone numbers
    .replace(/\s+/g, ' ')
    .replace(/^[\s-]+/, '')
    .trim();
  return /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(text) ? text : '';
};

const NOTICES: Record<Decision, Record<'fr' | 'en', (f: Facts) => string>> = {
  accepted: {
    fr: ({ name, guests, site }) => `${greet('Bonjour', name)}

Sidoine Vania et Jacques Romuald ont le plaisir de confirmer votre invitation à leur mariage, les 15 et 16 janvier 2027. Vous êtes attendu(e) à toutes les cérémonies, pour ${plural(guests, 'personne', 'personnes')}.

Le programme, les lieux et les itinéraires : ${site}

Nous avons hâte de partager ce moment avec vous. 🤍
Sidoine & Jacques`,
    en: ({ name, guests, site }) => `${greet('Hello', name)}

Sidoine Vania and Jacques Romuald are delighted to confirm your invitation to their wedding, on 15 and 16 January 2027. You are expected at all the ceremonies, for ${plural(guests, 'guest', 'guests')}.

The schedule, venues and directions: ${site}

We can't wait to share this moment with you. 🤍
Sidoine & Jacques`,
  },
  declined: {
    fr: ({ name }) => `${greet('Bonjour', name)}

Merci d'avoir pensé à nous. Sidoine et Jacques ne pourront malheureusement pas vous accueillir à leur mariage. Ils vous remercient de tout cœur pour vos pensées et vous souhaitent le meilleur. 🤍
Sidoine & Jacques`,
    en: ({ name }) => `${greet('Hello', name)}

Thank you for thinking of us. Sidoine and Jacques unfortunately won't be able to welcome you at their wedding. They thank you warmly for your thoughts and wish you all the best. 🤍
Sidoine & Jacques`,
  },
};

export const notice = (kind: Decision, guest: { name: string; guests: number; lang: 'fr' | 'en' }, site: string) =>
  NOTICES[kind][guest.lang]({ name: plain(guest.name), guests: guest.guests, site });
