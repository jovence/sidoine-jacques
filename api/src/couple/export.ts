import writeExcel from 'write-excel-file/node';
import { CEREMONIES } from '../dto.js';
import type { Guest } from '../guests.service.js';

const NAMES = { trad: 'Mariage traditionnel', civil: 'Célébration civile', church: 'Bénédiction nuptiale', party: 'Gala nuptial' };
const HEAD = ['Nom', 'Téléphone', 'Présent', 'Personnes', ...CEREMONIES.map((c) => NAMES[c]), 'Mot pour les mariés', 'Dernière réponse'];
const WIDTH = [30, 18, 10, 11, 21, 19, 21, 15, 50, 18];
const when = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Douala' });

/** An Excel file. Names and messages are written as text cells, so none of them can run as a formula. */
export async function workbook(guests: Guest[]): Promise<Buffer> {
  const text = (value: string) => ({ value, type: String, wrap: true, alignVertical: 'top' as const });
  const number = (value: number) => ({ value, type: Number, alignVertical: 'top' as const });
  const rows = [...guests].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((g) => [
    text(g.name), text(g.phone ?? ''), text(g.attending ? 'Oui' : 'Non'), number(g.guests),
    ...CEREMONIES.map((c) => number(g.ceremonies.includes(c) ? g.guests : 0)),
    text(g.message), text(when.format(g.updated_at)),
  ]);
  const head = HEAD.map((value) => ({ value, type: String, fontWeight: 'bold' as const, backgroundColor: '#6A0A10', textColor: '#FFFFFF', wrap: true }));
  const sum = (pick: (g: Guest) => number) => ({ ...number(guests.reduce((n, g) => n + pick(g), 0)), fontWeight: 'bold' as const });
  const total = [{ ...text('Total'), fontWeight: 'bold' as const }, null, null, sum((g) => g.guests), ...CEREMONIES.map((c) => sum((g) => (g.ceremonies.includes(c) ? g.guests : 0))), null, null];
  return writeExcel([head, ...rows, total], { columns: WIDTH.map((width) => ({ width })), stickyRowsCount: 1, sheet: 'Invités' }).toBuffer();
}
