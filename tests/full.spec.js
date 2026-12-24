// The whole journey with the real server and database: a guest answers, the couple see it.
// Needs the API running and the site built with VITE_API_URL=/api. See README.md, "Tests".
import { expect, test } from '@playwright/test';

const password = process.env.FULL_TEST_PASSWORD;
test.skip(!password, 'Set FULL_TEST_PASSWORD to the password of the running API');
test.describe.configure({ mode: 'serial', retries: 0 });

// No Cameroonian number starts with 60, so this can never touch the answer of a real guest.
const stamp = Date.now().toString().slice(-8);
const guest = `Marie Essai ${stamp}`, phone = `60${stamp.slice(-7)}`, privateWord = `Vivement le gala ${stamp}`, publicWord = `Que Dieu vous bénisse ${stamp}`;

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

test('a guest answers and writes in the guestbook', async ({ page }) => {
  await openInvitation(page);
  await page.fill('#r-name', guest);
  await page.fill('#r-tel', phone);
  await page.check('#r-yes');
  await page.uncheck('#r-trad');
  await page.getByRole('button', { name: 'Une personne de plus' }).click();
  await page.fill('#r-msg', privateWord);
  await page.locator('.panel .wide').click();
  await expect(page.locator('.done')).toContainText('Marie');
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
  await sheet.getByRole('button', { name: 'Gala nuptial' }).click();
  await sheet.getByRole('button', { name: 'Enregistrer' }).click();
  await page.locator('.guest', { hasText: name }).click();
  await sheet.getByRole('button', { name: 'Supprimer cet invité' }).click();
  await sheet.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.locator('.guest', { hasText: name })).toHaveCount(0);
});

test('a hidden message leaves the invitation; everything made here is deleted', async ({ page, context }) => {
  await enter(page);
  await tab(page, 'Messages').click();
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
