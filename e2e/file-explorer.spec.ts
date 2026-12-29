import {expect, test} from '@playwright/test';
import {expectNothingCut, testHostStylesheet, testLayout} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'no-match', 'error'];
const LONG = {
  'Opening hours.pdf': 'Opening_hours_for_every_shop_of_Featherstonehaugh_Cholmondeley_2027_final.pdf',
  'Catalogue': 'Catalogue of marine engineering and offshore supply for every partner',
  'Shared files': 'Files shared with Featherstonehaugh-Cholmondeley and partners',
};

testLayout('file-explorer', STATES, LONG, async (page, state) => {
  if (state !== 'normal') return;
  await page.getByRole('button', {name: /^Opening_hours/}).click();
  await expect(page.getByRole('region', {name: 'Details'})).toBeVisible();
  await expectNothingCut(page);
  await page.getByRole('button', {name: 'New folder'}).click();
  await page.getByRole('button', {name: 'Create folder'}).click();
  await expectNothingCut(page);
  await page.getByRole('button', {name: /^Catalogue/}).click();
  // A second level draws the button of the folder in between.
  await page.getByRole('button', {name: /^Photos/}).click();
});
testHostStylesheet('file-explorer', STATES, LONG);

test('a folder is opened, searched, added to and left with the keyboard', async ({page}) => {
  await page.goto('/preview/file-explorer');
  await page.getByRole('button', {name: /^Invoices/}).press('Enter');
  await expect(page.getByRole('heading', {level: 1, name: 'Invoices'})).toBeFocused();
  const search = page.getByRole('textbox', {name: 'Search this folder'});
  await search.fill('zebra');
  await page.getByRole('button', {name: 'Clear search', exact: true}).press('Enter');
  await expect(search).toHaveValue('');
  await page.getByRole('button', {name: 'New folder'}).press('Enter');
  await page.keyboard.type('Paid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', {name: /^Paid/})).toBeVisible();
  await page.getByRole('button', {name: 'Shared files'}).press('Enter');
  await expect(page.getByRole('heading', {level: 1, name: 'Shared files'})).toBeFocused();
});

test.describe('east of UTC, after midnight', () => {
  test.use({timezoneId: 'Asia/Bangkok'});

  test('a new folder carries the day where the reader is', async ({page}) => {
    await page.clock.setFixedTime(new Date('2026-12-29T18:00:00Z'));
    await page.goto('/preview/file-explorer');
    await page.getByRole('button', {name: 'New folder'}).click();
    await page.keyboard.type('Late');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', {name: /^Late/})).toContainText('30 Dec 2026');
  });
});
