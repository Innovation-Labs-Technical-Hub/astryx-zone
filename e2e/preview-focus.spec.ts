import {expect, test, type Page} from '@playwright/test';

// A preview opening in an error state must leave the page around it alone.

async function expectPageLeftAlone(page: Page, previews: number) {
  await expect(page.locator('iframe')).toHaveCount(previews);
  for (const frame of await page.locator('iframe').all()) {
    await expect(frame.contentFrame().getByRole('heading')).not.toHaveCount(0);
  }
  // Time for any focus or scroll that follows the first paint.
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  for (const frame of page.frames().slice(1)) {
    expect(await frame.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  }
}

test.use({viewport: {width: 390, height: 500}});

test('the gallery pictures take no focus and do not scroll the page', async ({page}) => {
  await page.goto('/');
  await expectPageLeftAlone(page, 16);
});

for (const state of ['normal', 'loading', 'empty', 'no-match', 'error']) {
  test(`the Record list ${state} preview takes no focus and does not scroll`, async ({page}) => {
    await page.goto(`/templates/record-list?state=${state}`);
    await expectPageLeftAlone(page, 1);
  });
}

for (const state of ['normal', 'loading', 'empty', 'error']) {
  test(`the Record detail ${state} preview takes no focus and does not scroll`, async ({page}) => {
    await page.goto(`/templates/record-detail?state=${state}`);
    await expectPageLeftAlone(page, 1);
  });
}

for (const state of ['normal', 'loading', 'error']) {
  test(`the Settings ${state} preview takes no focus and does not scroll`, async ({page}) => {
    await page.goto(`/templates/settings?state=${state}`);
    await expectPageLeftAlone(page, 1);
  });
}

for (const state of ['empty-password', 'refused']) {
  test(`the ${state} preview takes no focus until the form is used`, async ({page}) => {
    await page.goto(`/templates/sign-in?state=${state}`);
    await expectPageLeftAlone(page, 1);

    const form = page.locator('iframe').contentFrame();
    await form.getByLabel('Password').fill('');
    await form.getByRole('button', {name: 'Sign in'}).click();
    await expect(form.getByLabel('Password')).toBeFocused();
  });
}
