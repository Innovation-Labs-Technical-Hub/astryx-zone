import {expect, test, type Page} from '@playwright/test';
import {expectNothingCut, testHostStylesheet, testLayout} from './layout-helpers';

const STATES = ['normal', 'empty', 'missing', 'placing', 'error', 'done'];
const LONG = {
  'Brass deck lamp': 'Brass deck lamp with a hand-blown glass shade HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH',
  'Mai Tran': 'Wilhelmina Alexandra Featherstonehaugh-Cholmondeley van der Westhuizen',
  'mai.tran@example.com': 'purchasing.department.northharbour.embankment@featherstonehaughcholmondeley.example',
};

async function toPayment(page: Page) {
  for (const [field, value] of [
    ['Email', 'mai@example.com'],
    ['Full name', 'Mai Tran'],
    ['Street and number', '1 Pier Road'],
    ['Town or city', 'Eastport'],
    ['Postcode', '04631'],
  ]) {
    await page.getByRole('textbox', {name: new RegExp(`^${field}`)}).fill(value);
  }
  await page.getByRole('button', {name: 'Continue'}).click();
  await expectNothingCut(page);
  await page.getByRole('button', {name: 'Continue'}).click();
}

async function pay(page: Page, number: string) {
  await page.getByRole('textbox', {name: /^Card number/}).fill(number);
  await page.getByRole('textbox', {name: /^Expiry date/}).fill('09/29');
  await page.getByRole('textbox', {name: /^Security code/}).fill('123');
  await page.keyboard.press('Enter');
}

testLayout('checkout', STATES, LONG, async (page, state) => {
  if (state !== 'normal') return;
  await toPayment(page);
  // The errors of the card fields, which only a mistake draws.
  await page.getByRole('button', {name: /^Pay /}).click();
  await expect(page.getByText('Enter the date as MM/YY.').first()).toBeVisible();
});
testHostStylesheet('checkout', STATES, LONG);

test('an order is declined, then placed, and no card value leaves the page', async ({page}) => {
  const sent: string[] = [];
  page.on('request', request => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  await page.goto('/preview/checkout');
  await toPayment(page);
  await pay(page, '4000000000000002');
  await expect(page.getByRole('textbox', {name: /^Card number/})).toBeDisabled();
  await expect(page.getByText(/The card was declined/).first()).toBeVisible();
  // The field that had the focus was held while paying; the focus is not lost.
  await expect(page.getByRole('heading', {level: 2, name: 'Payment'})).toBeFocused();
  await pay(page, '4242424242424242');
  await expect(page.getByRole('heading', {level: 1, name: 'Order HS-1065 placed'})).toBeFocused();
  expect(sent.join('\n')).not.toMatch(/4000000000000002|4242424242424242/);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]) + document.cookie)).not.toMatch(
    /4242|0002/,
  );
});
