import {expect, test, type Page} from '@playwright/test';

// A preview opening in an error state must leave the page around it alone.

/** Waits until every preview on the page has painted, and whatever follows it. */
async function expectRunning(page: Page) {
  // Time for the gallery to start the pictures the page has come near.
  await page.waitForTimeout(250);
  for (const frame of await page.locator('iframe').all()) {
    await expect(frame.contentFrame().getByRole('heading')).not.toHaveCount(0, {timeout: 60_000});
  }
  // Time for any focus or scroll that follows the first paint.
  await page.waitForTimeout(1000);
}

async function expectNoFocus(page: Page) {
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
  for (const frame of page.frames().slice(1)) {
    expect(await frame.evaluate(() => document.activeElement?.tagName), frame.url()).toBe('BODY');
  }
}

async function expectPageLeftAlone(page: Page, previews: number) {
  await expect(page.locator('iframe')).toHaveCount(previews);
  await expectRunning(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expectNoFocus(page);
}

test.use({viewport: {width: 390, height: 500}});

// A gallery picture loads when the page comes near it, so this reads the whole page
// down, a window at a time, and looks again after every step.
test('the gallery pictures take no focus and do not scroll the page, however late they load', async ({
  page,
}) => {
  // Every picture is a running page, so this one takes longer with each template.
  test.setTimeout(600_000);
  await page.goto('/');
  // One picture for every state of every template.
  const cards = page.locator('.gallery-states > li');
  await expect(cards).not.toHaveCount(0);
  const step = page.viewportSize()!.height;
  for (let top = 0; ; top += step) {
    const at = await page.evaluate(to => {
      window.scrollTo(0, to);
      return window.scrollY;
    }, top);
    await expectRunning(page);
    expect(await page.evaluate(() => window.scrollY), `scroll after step ${top}`).toBe(at);
    await expectNoFocus(page);
    if (top + step >= (await page.evaluate(() => document.documentElement.scrollHeight))) break;
  }
  // Nothing was left unread.
  await expect(page.locator('iframe')).toHaveCount(await cards.count());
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
