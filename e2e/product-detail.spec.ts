import {expect, test} from '@playwright/test';
import {
  BROKEN_TEXT,
  expectLinesKept,
  testHostStylesheet,
  testLayout,
  useLongValues,
} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'error', 'added', 'sold-out'];
const LONG = {
  'colours: [': [
    'colours: [',
    "{value: 'night', label: 'Midnight blue', tint: 'blue'},",
    "{value: 'long', label: 'HarboursideClayFromTheNorthernEmbankmentAndQuays', tint: 'red'},",
  ].join(''),
  'Enamel mug': 'FeatherstonehaughCholmondeleyMarineEngineeringDoubleWallEnamelMug',
  'Delivery and returns': 'Delivery and returns HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVEN',
  'lead-free enamel': 'HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH enamel',
  'It holds 350 ml': '\\r\\n\\nIt holds 350 ml',
  'A chip changes': '\\n\\nA chip changes',
};

testLayout('product-detail', STATES, LONG, async (page, state) => {
  if (state !== 'normal') return;
  for (const name of [/^Delivery and returns/, 'Size']) await page.getByRole('button', {name}).click();
});
testHostStylesheet('product-detail', STATES, LONG);

test('a picture, a colour and a quantity are chosen with the keyboard, then added', async ({page}) => {
  await page.goto('/preview/product-detail');
  await page.getByRole('radio', {name: 'Show picture: Side'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', {name: 'Show picture: From above'})).toBeChecked();
  await expect(page.getByRole('img', {name: 'Enamel mug, Sea, From above'})).toBeVisible();
  // The whole picture answers a click, not only its hidden control.
  await page.getByRole('img', {name: 'On a board', exact: true}).click();
  await expect(page.getByRole('img', {name: 'Enamel mug, Sea, On a board'})).toBeVisible();
  await page.getByRole('radio', {name: 'Moss'}).click();
  for (let i = 0; i < 5; i += 1) await page.getByRole('button', {name: 'One more'}).press('Enter');
  await page.getByRole('button', {name: 'Add to cart'}).press('Enter');
  await expect(page.getByText('You can add at most 5 at once.').first()).toBeVisible();
  await page.getByRole('button', {name: 'One fewer'}).press('Enter');
  await page.getByRole('button', {name: 'Add to cart'}).press('Enter');
  await expect(page.getByText('Added 5 × Enamel mug (Moss) to the cart').first()).toBeVisible();
});

const TEXTS = [
  ['the description', 'A steel mug under a tough enamel coat. It holds 350 ml, goes from the stove to the table and survives being dropped.'],
  ['a detail text', 'Steel with a lead-free enamel. A chip changes its looks, not its use.'],
];

for (const [name, sample] of TEXTS) {
  test(`${name} keeps the line breaks it was loaded with`, async ({page}) => {
    await useLongValues(page, 'product-detail', {[sample]: BROKEN_TEXT});
    await page.goto('/preview/product-detail');
    await expectLinesKept(page.getByText('First line'));
  });
}

test('the choice buttons keep their size', async ({page}) => {
  await page.goto('/preview/product-detail');
  const group = page.getByRole('radiogroup', {name: 'Colour'});
  const height = async (target: typeof group) => Math.round((await target.boundingBox())!.height);
  expect(await height(group)).toBe(32);
  for (const choice of await group.getByRole('radio').all()) expect(await height(choice)).toBe(24);
});

test('a sample with no colours and no details still shows', async ({page}) => {
  // Each list a reader fills in is left empty in the file that is served.
  await useLongValues(page, 'product-detail', {'colours: [': 'colours: [], spareColours: [', 'details: [': 'details: [], spareDetails: ['});
  await page.goto('/preview/product-detail');
  await expect(page.getByRole('heading', {name: 'Enamel mug'})).toBeVisible();
});
