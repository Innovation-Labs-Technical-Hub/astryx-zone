import {expect, test, type Page} from '@playwright/test';
import {changeTemplate, expectNothingCut} from './record-detail-helpers';

// The rules of a new Vite project's demo stylesheet that reach a template, with
// its dark mode colours. A template is meant to stay readable if they stay.
const HOST_STYLES = `
  :root {
    --text-h: #f3f4f6;
    --heading: system-ui, sans-serif;
    font: 18px/145% system-ui, sans-serif;
    letter-spacing: 0.18px;
    color: #9ca3af;
  }
  @media (max-width: 1024px) { :root { font-size: 16px; } }
  #root { width: 1126px; max-width: 100%; margin: 0 auto; text-align: center;
    border-inline: 1px solid #2e303a; box-sizing: border-box; }
  body { margin: 0; }
  h1, h2 { font-family: var(--heading); font-weight: 500; color: var(--text-h); }
  h1 { font-size: 56px; letter-spacing: -1.68px; margin: 32px 0; }
  h2 { font-size: 24px; line-height: 118%; margin: 0 0 8px; }
  @media (max-width: 1024px) { h1 { font-size: 36px; } h2 { font-size: 20px; } }
  p { margin: 0; }
`;

const colorOf = (page: Page, name: string) =>
  page.getByRole('heading', {name, exact: true}).evaluate(h => getComputedStyle(h).color);

for (const [state, name] of [
  ['normal', 'Orders'],
  ['empty', 'No orders yet'],
  ['no-match', 'No orders match your search'],
]) {
  test(`"${name}" keeps the theme's text colour under the demo stylesheet`, async ({page}) => {
    await page.goto(`/preview/record-list?state=${state}`);
    const themeColor = await colorOf(page, name);
    await page.addStyleTag({content: HOST_STYLES});
    expect(await colorOf(page, name)).toBe(themeColor);
  });
}

for (const styles of ['without', 'under']) {
  for (const width of [1280, 1025, 1024, 899, 768, 640, 390, 320]) {
    test(`at ${width}px amounts and order numbers stay whole ${styles} the demo stylesheet`, async ({
      page,
    }) => {
      await page.setViewportSize({width, height: 700});
      await page.goto('/preview/record-list');
      if (styles === 'under') await page.addStyleTag({content: HOST_STYLES});
      await page.evaluate(() => document.fonts.ready);
      // The largest total and an ordinary order number.
      for (const text of ['$1,284,500.00', width < 640 ? 'HS-1064, 23 Dec 2026' : 'HS-1064']) {
        const {lines, uncut} = await page.getByText(text, {exact: true}).evaluate(element => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
          // A table cell and a list line both hide what overflows them, so one
          // line can still be cut off. Find the nearest box that clips.
          let clip: Element | null = element;
          while (clip && getComputedStyle(clip).overflowX === 'visible') clip = clip.parentElement;
          const box = clip?.getBoundingClientRect();
          const text = range.getBoundingClientRect();
          const uncut = !box || (text.left >= box.left - 0.5 && text.right <= box.right + 0.5);
          return {lines, uncut};
        });
        expect(lines, text).toBe(1);
        expect(uncut, `${text} not cut off`).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
}

for (const [state, name] of [
  ['normal', 'Order HS-1062'],
  ['normal', 'Delivery'],
  ['empty', 'Order not found'],
]) {
  test(`"${name}" keeps the theme's text colour under the demo stylesheet`, async ({page}) => {
    await page.goto(`/preview/record-detail?state=${state}`);
    const themeColor = await colorOf(page, name);
    await page.addStyleTag({content: HOST_STYLES});
    expect(await colorOf(page, name)).toBe(themeColor);
  });
}

for (const width of [1280, 1025, 1024, 640, 639, 390, 320]) {
  test(`at ${width}px Record detail cuts nothing off under the demo stylesheet`, async ({page}) => {
    await page.setViewportSize({width, height: 760});
    await changeTemplate(page, 'long', 'delete-fails');
    for (const state of ['normal', 'loading', 'empty', 'error']) {
      await page.goto(`/preview/record-detail?state=${state}`);
      await page.addStyleTag({content: HOST_STYLES});
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expectNothingCut(page);
    }
    await page.goto('/preview/record-detail');
    await page.addStyleTag({content: HOST_STYLES});
    await page.getByRole('button', {name: 'Delete', exact: true}).click();
    await page.waitForTimeout(500);
    await expectNothingCut(page);
    await page.getByRole('alertdialog').getByRole('button', {name: 'Delete order'}).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expectNothingCut(page);
  });
}

test('Record detail keeps its alignment and letter spacing under the demo stylesheet', async ({
  page,
}) => {
  await page.goto('/preview/record-detail');
  const value = page.getByText('Osei & Daughters');
  const badge = page.getByText('Waiting');
  const look = async () => ({
    value: await value.evaluate(e => [getComputedStyle(e).textAlign, getComputedStyle(e).letterSpacing]),
    // The badge stays beside the title.
    gap: await badge.evaluate(e => {
      const title = document.querySelector('h1')!.getBoundingClientRect();
      return Math.round(e.getBoundingClientRect().left - title.right) < 24;
    }),
  });
  const without = await look();
  await page.addStyleTag({content: HOST_STYLES});
  expect(await look()).toEqual(without);
});
