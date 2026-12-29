import {expect, test, type Page} from '@playwright/test';

// A gallery picture is a running page, so it loads only when the page comes near it.

const cards = (page: Page) => page.locator('.gallery-states > li');

/** For each card: how far down the window it starts, and whether its picture runs. */
const lookAtCards = (page: Page) =>
  cards(page).evaluateAll(items =>
    items.map(item => {
      const {top, bottom, height} = item.getBoundingClientRect();
      return {top, bottom, height, runs: item.querySelector('iframe') !== null};
    }),
  );

test.use({viewport: {width: 390, height: 500}});

test('only the pictures near the window run, and the others keep their space', async ({page}) => {
  // A late picture may take a minute, longer than the usual limit of a test.
  test.slow();
  await page.goto('/');
  // The first picture of a cold server can take longer than five seconds.
  await expect(page.locator('iframe').first()).toBeAttached({timeout: 60_000});
  await page.waitForTimeout(500);
  const before = await lookAtCards(page);
  const window_ = page.viewportSize()!.height;
  // On screen: running. More than a window further down: not yet.
  const onScreen = before.filter(card => card.top < window_);
  const farDown = before.filter(card => card.top > 2 * window_);
  expect(onScreen.length).toBeGreaterThan(0);
  expect(farDown.length).toBeGreaterThan(0);
  expect(onScreen.every(card => card.runs)).toBe(true);
  expect(farDown.some(card => card.runs)).toBe(false);
  // Just below the window, within the half window: running before it is seen.
  const justBelow = before.filter(card => card.top > window_ && card.top < 1.4 * window_);
  expect(justBelow.length).toBeGreaterThan(0);
  expect(justBelow.every(card => card.runs)).toBe(true);

  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  const pageHeight = await height();
  await cards(page).last().scrollIntoViewIfNeeded();
  await expect(cards(page).last().locator('iframe')).toBeAttached();
  await expect(
    cards(page).last().locator('iframe').contentFrame().getByRole('heading'),
  ).not.toHaveCount(0, {timeout: 60_000});
  // Nothing moved: the page is as tall, and each card as high, as before.
  expect(await height()).toBe(pageHeight);
  expect((await lookAtCards(page)).map(card => card.height)).toEqual(before.map(card => card.height));
  // What ran before still runs.
  await expect(cards(page).first().locator('iframe')).toBeAttached();
});

test('the keyboard reaches a picture far down, which then runs and opens', async ({page}) => {
  // A late picture may take a minute, longer than the usual limit of a test.
  test.slow();
  await page.goto('/');
  const links = cards(page).getByRole('link');
  const last = links.last();
  await expect(cards(page).last().locator('iframe')).toHaveCount(0);
  await links.first().focus();
  const count = await links.count();
  for (let index = 1; index < count; index += 1) await page.keyboard.press('Tab');
  await expect(last).toBeFocused();
  await expect(cards(page).last().locator('iframe')).toBeAttached();
  await expect(
    cards(page).last().locator('iframe').contentFrame().getByRole('heading'),
  ).not.toHaveCount(0, {timeout: 60_000});
  // The picture that just loaded left the focus where it was.
  await page.waitForTimeout(1000);
  await expect(last).toBeFocused();
  const address = (await last.getAttribute('href'))!;
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(address);
  await expect(page.locator('iframe.stage')).toBeVisible();
});
