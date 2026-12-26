// The whole journey with the real server and database: a guest asks for an invitation, the couple accept it.
// The numbers used below start with 600, which no Cameroonian number does: the API never hands them to NKUL,
// so no WhatsApp message can reach anyone.
// Needs the API running and the site built with VITE_API_URL=/api. See README.md, "Tests".
import { expect, test } from '@playwright/test';

const password = process.env.FULL_TEST_PASSWORD;
test.skip(!password, 'Set FULL_TEST_PASSWORD to the password of the running API');
test.describe.configure({ mode: 'serial', retries: 0 });

// No Cameroonian number starts with 600, so this can never touch the answer of a real guest.
const stamp = Date.now().toString().slice(-8);
const testNumber = (n) => `600${String((Number(stamp.slice(-6)) + n) % 1e6).padStart(6, '0')}`;
const guest = `Marie Essai ${stamp}`, phone = testNumber(0), privateWord = `Vivement le gala ${stamp}`, publicWord = `Que Dieu vous bénisse ${stamp}`;

async function openInvitation(page) {
  await page.goto('/');
  await page.locator('.cover button').click();
  await expect(page.locator('.cover')).toHaveCount(0);
}
async function enter(page) {
  await page.goto('/maries/');
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.locator('.total')).toBeVisible();
}
const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name });

test('a guest asks for an invitation and writes in the guestbook', async ({ page }) => {
  await openInvitation(page);
  await page.fill('#r-name', guest);
  await page.fill('#r-tel', phone);
  await page.check('#r-yes');
  await page.getByRole('button', { name: 'Une personne de plus' }).click();
  await page.fill('#r-msg', privateWord);
  await page.locator('.panel .wide').click();
  await expect(page.locator('.done')).toContainText('Demande transmise, Marie');
  await expect(page.locator('.done small')).toHaveCount(0);
  await page.fill('#b-name', guest);
  await page.fill('#b-msg', publicWord);
  await page.getByRole('button', { name: 'Publier' }).click();
  const word = page.locator('.word', { hasText: publicWord });
  await expect(word).toBeVisible();
  await word.getByRole('button', { name: 'Réagir avec ❤️' }).click();
  await expect(word.getByRole('button', { name: 'Réagir avec ❤️' })).toHaveText('❤️1');
});

test('another phone sees the guestbook, never the private word', async ({ page }) => {
  await openInvitation(page);
  await expect(page.locator('.word', { hasText: publicWord }).getByRole('button', { name: 'Réagir avec ❤️' })).toHaveText('❤️1');
  expect(await page.content()).not.toContain(privateWord);
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/maries/');
  await page.getByLabel('Mot de passe', { exact: true }).fill('pas le bon');
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.getByRole('alert')).toHaveText('Ce mot de passe n’est pas le bon.');
});

test('the couple accept the request', async ({ page }) => {
  await enter(page);
  await page.locator('.todo').click();
  await page.getByLabel('Chercher un invité').fill(stamp);
  await expect(page.locator('.guest .badge')).toHaveText('À valider · 2 personnes');
  await page.locator('.guest').click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Accepter', exact: true }).click();
  await expect(sheet).toContainText('Son invitation partira sur WhatsApp');
  await sheet.getByRole('button', { name: 'Oui, accepter' }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole('button', { name: 'Présents' }).click();
  await expect(page.locator('.guest .badge')).toHaveText('Vient · 2 personnes');
  await expect(page.locator('.guest .wire')).toContainText('WhatsApp :');
});

test('an answer that changed under an open sheet is never acted on', async ({ page }) => {
  const name = `Paul Essai ${stamp}`, number = `+237${testNumber(1)}`;
  const answers = async (attending, guests) => expect((await page.request.post('/api/rsvp', { data: { name, phone: number, attending, guests, message: '', lang: 'fr' } })).ok()).toBe(true);
  await answers(true, 2);
  await enter(page);
  await tab(page, 'Invités').click();
  await page.getByLabel('Chercher un invité').fill(name);
  const sheet = page.getByRole('dialog'), row = page.locator('.guest', { hasText: name });
  const accept = async () => {
    await sheet.getByRole('button', { name: 'Accepter', exact: true }).click();
    await sheet.getByRole('button', { name: 'Oui, accepter' }).click();
    await expect(sheet.getByRole('alert')).toContainText('Cette réponse vient de changer');
    await expect(sheet.getByRole('button', { name: 'Oui, accepter' })).toHaveCount(0);
  };

  // A bigger party than the couple were shown.
  await row.click();
  await expect(sheet.locator('output')).toHaveText('2');
  await answers(true, 10);
  await accept();
  await expect(sheet.locator('output')).toHaveText('10');
  await expect(sheet.locator('.decide .badge')).toHaveText('À valider');

  // The guest cancels: saving the sheet afterwards must not accept them.
  await answers(false, 0);
  await accept();
  await expect(sheet.getByRole('button', { name: 'Ne vient pas' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.getByRole('button', { name: 'Accepter', exact: true })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(row.locator('.badge')).toHaveText('Ne vient pas');

  // A correction typed over an answer that has changed is refused, and the sheet starts again.
  await row.click();
  await sheet.getByLabel('Nom', { exact: true }).fill(`${name} corrigé`);
  await answers(true, 3);
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet.getByRole('alert')).toContainText('Cette réponse vient de changer');
  await expect(sheet.getByLabel('Nom', { exact: true })).toHaveValue(name);
  await expect(sheet.locator('output')).toHaveText('3');

  // Another guest's number is a different refusal: what was typed stays.
  await sheet.getByLabel('Téléphone (facultatif)').fill(phone);
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet.getByRole('alert')).toContainText('celui d’un autre invité');
  await expect(sheet.getByLabel('Téléphone (facultatif)')).toHaveValue(phone);

  await sheet.getByRole('button', { name: 'Supprimer cet invité' }).click();
  await sheet.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(row).toHaveCount(0);
});

test('two phones cannot undo each other’s decision', async ({ page, browser }) => {
  const name = `Luc Essai ${stamp}`, number = `+237${testNumber(2)}`;
  expect((await page.request.post('/api/rsvp', { data: { name, phone: number, attending: true, guests: 2, message: '', lang: 'fr' } })).ok()).toBe(true);
  const context = await browser.newContext(), other = await context.newPage();
  const openSheet = async (p) => {
    await enter(p);
    await tab(p, 'Invités').click();
    await p.getByLabel('Chercher un invité').fill(name);
    await p.locator('.guest').click();
    await expect(p.getByRole('dialog').locator('.decide .badge')).toHaveText('À valider');
  };
  await openSheet(page);
  await openSheet(other);
  const a = page.getByRole('dialog'), b = other.getByRole('dialog');
  await a.getByRole('button', { name: 'Accepter', exact: true }).click();
  await a.getByRole('button', { name: 'Oui, accepter' }).dblclick(); // the second tap must change nothing and show nothing
  await expect(a).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await b.getByRole('button', { name: 'Refuser', exact: true }).click();
  await b.getByRole('button', { name: 'Oui, refuser' }).click();
  await expect(b.getByRole('alert')).toContainText('Cette réponse vient de changer');
  await expect(b.locator('.decide .badge')).toHaveText('Accepté');
  await expect(b.getByRole('button', { name: 'Oui, refuser' })).toHaveCount(0);
  const found = (await (await other.request.get('/api/couple/overview')).json()).guests.find((g) => g.name === name);
  expect([found.status, found.notice_kind]).toEqual(['accepted', 'accepted']);
  // The guest then cancels while the invitation is still waiting to leave: it is called off, not failed.
  expect((await other.request.post('/api/rsvp', { data: { name, phone: number, attending: false, guests: 0, message: '', lang: 'fr' } })).ok()).toBe(true);
  await page.getByRole('button', { name: 'Actualiser' }).click();
  await expect(page.locator('.guest .badge')).toHaveText('Ne vient pas');
  await page.locator('.guest').click();
  // Whether the invitation was still waiting or had already left depends on the worker's timing: both are right.
  await expect(a).toContainText(/Message annulé \(la décision a changé\)|Message transmis à WhatsApp/);
  await expect(a.getByRole('button', { name: 'Renvoyer' })).toHaveCount(0);
  expect((await other.request.delete(`/api/couple/guests/${found.id}`)).status()).toBe(204);
  await context.close();
});

test('the couple find the guest, correct the answer, and get the Excel file', async ({ page }) => {
  await enter(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await tab(page, 'Invités').click();
  await page.getByLabel('Chercher un invité').fill(stamp);
  await expect(page.locator('.guests li')).toHaveCount(1);
  await page.locator('.guest').click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.locator('blockquote')).toHaveText(privateWord);
  await expect(sheet.locator('output')).toHaveText('2');
  await sheet.getByRole('button', { name: 'Une personne de plus' }).click();
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator('.many')).toHaveText('3');
  const file = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Excel' }).click();
  expect((await file).suggestedFilename()).toBe('invites-sidoine-jacques.xlsx');
});

test('the couple add a guest who called, then remove them', async ({ page }) => {
  await enter(page);
  await tab(page, 'Invités').click();
  await page.getByRole('button', { name: 'Ajouter' }).click();
  const sheet = page.getByRole('dialog'), name = `Maman Rose ${stamp}`;
  await sheet.getByLabel('Nom', { exact: true }).fill(name);
  await sheet.getByLabel('Téléphone (facultatif)').fill('+33 6 12');
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(sheet.getByRole('alert')).toContainText('n’est pas complet');
  await sheet.getByLabel('Téléphone (facultatif)').fill('');
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await page.locator('.guest', { hasText: name }).click();
  await sheet.getByRole('button', { name: 'Supprimer cet invité' }).click();
  await sheet.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.locator('.guest', { hasText: name })).toHaveCount(0);
});

test('a hidden message leaves the invitation; everything made here is deleted', async ({ page, context }) => {
  await enter(page);
  await expect(page.locator('.latest li', { hasText: publicWord })).toContainText(guest);
  await page.getByRole('button', { name: 'Voir tous les messages' }).click();
  await expect(page.locator('.notes li', { hasText: publicWord })).toBeVisible();
  await page.getByRole('button', { name: /Mots privés/ }).click();
  await expect(page.locator('.notes li', { hasText: privateWord })).toBeVisible();
  await page.getByRole('button', { name: /Livre d’or/ }).click();
  const note = page.locator('.notes li', { hasText: publicWord });
  await note.getByRole('button', { name: 'Masquer' }).click();
  await expect(note.getByRole('button', { name: 'Afficher' })).toBeVisible();
  const visitor = await context.newPage();
  await openInvitation(visitor);
  await expect(visitor.locator('.word')).not.toContainText([publicWord]);
  await visitor.close();
  await note.getByRole('button', { name: 'Supprimer' }).click();
  await note.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(note).toHaveCount(0);
  await tab(page, 'Invités').click();
  await page.locator('.guest', { hasText: guest }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer cet invité' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.locator('.guest', { hasText: guest })).toHaveCount(0);
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByLabel('Mot de passe', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Mot de passe', { exact: true })).toBeVisible();
});
