import writeExcel from 'write-excel-file/node';
import type { Guest } from '../guests.service.js';

const HEAD = ['Nom', 'Téléphone', 'Statut', 'Présent', 'Personnes', 'Mot pour les mariés', 'Dernière réponse'];
const STATUS = { accepted: 'Accepté', pending: 'À valider', declined: 'Refusé', not_coming: 'Ne vient pas' };
const WIDTH = [30, 18, 15, 10, 11, 50, 18];
const when = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Douala' });

/** An Excel file. Names and messages are written as text cells, so none of them can run as a formula. */
export async function workbook(guests: Guest[]): Promise<Buffer> {
  const text = (value: string) => ({ value, type: String, wrap: true, alignVertical: 'top' as const });
  const number = (value: number) => ({ value, type: Number, alignVertical: 'top' as const });
  const rows = [...guests].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((g) => [
    text(g.name), text(g.phone ?? ''), text(STATUS[g.status]), text(g.attending ? 'Oui' : 'Non'), number(g.guests),
    text(g.message), text(when.format(g.updated_at)),
  ]);
  const head = HEAD.map((value) => ({ value, type: String, fontWeight: 'bold' as const, backgroundColor: '#6A0A10', textColor: '#FFFFFF', wrap: true }));
  const invited = guests.filter((g) => g.status === 'accepted');
  const people = { ...number(invited.reduce((n, g) => n + g.guests, 0)), fontWeight: 'bold' as const };
  const total = [{ ...text('Total (acceptés)'), fontWeight: 'bold' as const }, null, null, null, people, null, null];
  return writeExcel([head, ...rows, total], { columns: WIDTH.map((width) => ({ width })), stickyRowsCount: 1, sheet: 'Invités' }).toBuffer();
}
