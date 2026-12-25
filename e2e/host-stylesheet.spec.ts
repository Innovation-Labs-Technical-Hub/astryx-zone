import {expect, test, type Page} from '@playwright/test';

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

