import {expect, test} from '@playwright/test';
import {testHostStylesheet, testLayout} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'error'];
const LONG = {
  'Harbour Supplies online shop':
    'Featherstonehaugh-Cholmondeley Marine Engineering and Offshore Supply Partnership online shop',
  'Elsewhere': 'Harboursidedeliverybaynumbertwentysevennorth and the islands beyond',
  '/products': '/catalogue/marine-engineering/offshore-supply/brass-deck-lamps-and-fittings',
};

testLayout('dashboard', STATES, LONG);
testHostStylesheet('dashboard', STATES, LONG);

test('choosing a period changes the figures on the page', async ({page}) => {
  await page.goto('/templates/dashboard');
  const frame = page.locator('iframe.stage').contentFrame();
  for (const days of ['7', '90', '30']) {
    await frame.getByRole('radio', {name: `${days} days`}).click();
    await expect(page.getByRole('radio', {name: 'Loading'})).toBeChecked();
    await expect(frame.getByRole('img', {name: new RegExp(`over ${days} days`)})).toBeVisible();
    await expect(page.getByRole('radio', {name: 'Normal'})).toBeChecked();
  }
});
