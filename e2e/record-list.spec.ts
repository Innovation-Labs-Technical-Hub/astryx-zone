import {expect, test, type Page} from '@playwright/test';

const STATES = [
  ['Normal', 'normal'],
  ['Loading', 'loading'],
  ['Empty', 'empty'],
  ['No match', 'no-match'],
  ['Error', 'error'],
];

const preview = (page: Page) => page.locator('iframe.stage').contentFrame();

/** What only this state shows. */
async function expectState(page: Page, state: string) {
  const frame = preview(page);
  await expect(frame.getByRole('heading', {level: 1, name: 'Orders'})).toBeVisible();
  await expect(frame.getByRole('link', {name: 'HS-1064'})).toHaveCount(state === 'normal' ? 1 : 0);
  await expect(frame.locator('[aria-busy="true"] tbody tr')).toHaveCount(state === 'loading' ? 10 : 0);
  await expect(frame.getByText('No orders yet')).toHaveCount(state === 'empty' ? 1 : 0);
  await expect(frame.getByText('No orders match your search')).toHaveCount(
    state === 'no-match' ? 1 : 0,
  );
  await expect(frame.getByText('Orders could not be loaded')).toHaveCount(state === 'error' ? 1 : 0);
}

for (const [label, state] of STATES) {
  test(`the ${label} picture and a new tab on its address show that state`, async ({
    page,
    context,
  }) => {
    await page.goto('/');
    const row = page.getByRole('region', {name: 'Record list'});
    await row.getByRole('listitem').filter({hasText: label}).click();
    await expect(page).toHaveURL(`/templates/record-list?state=${state}`);
    await expectState(page, state);

    const tab = await context.newPage();
    await tab.goto(page.url());
    await expect(tab.getByRole('radio', {name: label})).toBeChecked();
    await expectState(tab, state);
  });
}

test('the state switch changes the running template', async ({page}) => {
  await page.goto('/templates/record-list');
  for (const [label, state] of [...STATES, STATES[0]]) {
    await page.getByRole('radio', {name: label}).click();
    await expect(page).toHaveURL(`/templates/record-list?state=${state}`);
    await expectState(page, state);
  }
});

test('"Try again" brings the rows without ever saying there are none', async ({page}) => {
  await page.goto('/templates/record-list?state=error');
  const frame = preview(page);
  await frame.getByRole('button', {name: 'Try again'}).click();
  await expectState(page, 'loading');
  await expect(frame.getByRole('heading', {name: 'Orders'})).toBeFocused();
  await expect(frame.getByText(/no orders|no records|0 results/i)).toHaveCount(0);
  await expectState(page, 'normal');
  await expect(page.getByRole('radio', {name: 'Normal'})).toBeChecked();
});

test('a search with no match can be cleared to get every row back', async ({page}) => {
  await page.goto('/templates/record-list');
  const frame = preview(page);
  const search = frame.getByRole('combobox', {name: 'Search orders'});
  await search.fill('zebra');
  await search.press('Enter');
  await expectState(page, 'no-match');
  await expect(page.getByRole('radio', {name: 'No match'})).toBeChecked();
  await expect(search).toBeFocused();
  // Tab goes on to the field's own clear button, then to "Clear search".
  await search.press('Tab');
  await page.keyboard.press('Tab');
  await expect(frame.getByRole('button', {name: 'Clear search'})).toBeFocused();
  await frame.getByRole('button', {name: 'Clear search'}).click();
  await expectState(page, 'normal');
  await expect(search).toBeFocused();
  await expect(frame.getByRole('button', {name: 'Go to page 3'})).toBeVisible();
});

test('a new page starts at the top of the list', async ({page}) => {
  await page.goto('/preview/record-list');
  await page.getByRole('button', {name: 'Go to page 2'}).click();
  await expect(page.getByRole('link', {name: 'HS-1054'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Orders'})).toBeInViewport();
});

for (const width of [1280, 1025, 640]) {
  test(`at ${width}px the table shows and the page does not scroll sideways`, async ({page}) => {
    await page.setViewportSize({width, height: 700});
    await page.goto('/preview/record-list');
    await expect(page.getByRole('table')).toBeVisible();
    // The table scrolls inside its own region when it does not fit.
    const region = page.locator('[data-scroll-axis]');
    expect(await region.evaluate(box => box.scrollWidth - box.clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

for (const width of [639, 390, 320]) {
  test(`at ${width}px each order is one line with one tab stop`, async ({page}) => {
    await page.setViewportSize({width, height: 700});
    await page.goto('/preview/record-list');
    await expect(page.getByRole('table')).toHaveCount(0);
    await page.getByRole('combobox', {name: 'Search orders'}).focus();
    for (const id of ['HS-1064', 'HS-1063']) {
      await page.keyboard.press('Tab');
      await expect(page.locator(':focus')).toHaveAccessibleName(new RegExp(id));
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test.describe('on a touch phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

  test('the menu opens from its button, and Escape returns there', async ({page}) => {
    await page.goto('/preview/record-list');
    await expect(page.getByRole('link', {name: 'Customers'})).toBeHidden();
    const button = page.getByRole('button', {name: /menu|navigation/i});
    await button.click();
    for (const name of ['Orders', 'Customers', 'Stock']) {
      await expect(page.getByRole('link', {name, exact: true})).toBeVisible();
    }
    // Astryx puts the focus on the menu panel itself; Tab goes on into it.
    await expect(page.locator(':focus').getByRole('link', {name: 'Customers'})).toBeVisible();
    for (let presses = 0; presses < 2; presses++) {
      if (await page.getByRole('link', {name: 'Orders', exact: true}).evaluate(e => e === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(page.getByRole('link', {name: 'Orders', exact: true})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('link', {name: 'Customers'})).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('a search with no match can be made and cleared', async ({page}) => {
    await page.goto('/preview/record-list');
    await page.getByRole('button', {name: /search orders/i}).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('searchbox').fill('zebra');
    await sheet.getByRole('button', {name: '"zebra"'}).click();
    await sheet.getByRole('button', {name: 'Done'}).click();
    await expect(page.getByRole('heading', {name: 'No orders match your search'})).toBeVisible();
    await page.getByRole('button', {name: 'Clear search'}).click();
    await expect(page.getByRole('link', {name: /HS-1064/})).toBeVisible();
  });
});
