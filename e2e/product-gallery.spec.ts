import {expect, test} from '@playwright/test';
import {testHostStylesheet, testLayout, useLongValues} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'no-match', 'error'];
const LONG = {
  'const CATEGORIES = [':
    "const CATEGORIES = ['Clothing', 'Kitchenware', 'Deck hardware', 'FeatherstonehaughCholmondeleyMarineEngineeringSundries', ",
  'Brass deck lamp': 'FeatherstonehaughCholmondeleyMarineEngineeringDeckLampInSolidPolishedBrass',
  'A warm light for late evenings on the water.':
    'HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH',
};

testLayout('product-gallery', STATES, LONG, async (page, state) => {
  if (state !== 'normal') return;
  await page.getByRole('button', {name: 'Add Enamel mug to cart'}).click();
});
testHostStylesheet('product-gallery', STATES, LONG);

test('products are filtered, sorted and added with the keyboard', async ({page}) => {
  await page.goto('/preview/product-gallery');
  const names = page.getByRole('heading', {level: 2});
  await page.getByRole('radio', {name: 'Lighting'}).click();
  await expect(names).toHaveText(['Brass deck lamp', 'Paper lantern']);
  await page.getByRole('combobox', {name: 'Sort by'}).click();
  await page.getByRole('option', {name: 'Price, low to high'}).click();
  await expect(names).toHaveText(['Paper lantern', 'Brass deck lamp']);
  await page.getByRole('button', {name: 'Add Paper lantern to cart'}).press('Enter');
  await expect(page.getByText('Cart: 1')).toBeVisible();
  await page.getByRole('textbox', {name: 'Search products'}).fill('anchor');
  await page.getByRole('button', {name: 'Show all products'}).press('Enter');
  await expect(page.getByRole('heading', {level: 1})).toBeFocused();
});

test('the choice buttons keep their size', async ({page}) => {
  await page.goto('/preview/product-gallery');
  const group = page.getByRole('radiogroup', {name: 'Category'});
  const height = async (target: typeof group) => Math.round((await target.boundingBox())!.height);
  expect(await height(group)).toBe(32);
  for (const choice of await group.getByRole('radio').all()) expect(await height(choice)).toBe(24);
});

test('a page with no sample products still shows', async ({page}) => {
  // Each list a reader fills in is left empty in the file that is served.
  await useLongValues(page, 'product-gallery', {'const SAMPLE_PRODUCTS = [': 'const SAMPLE_PRODUCTS = [], spare = ['});
  await page.goto('/preview/product-gallery');
  await expect(page.getByRole('heading', {name: 'Nothing for sale yet'})).toBeVisible();
});
