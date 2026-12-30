import {expect, test, type Locator, type Page} from '@playwright/test';
import {expectNothingCut} from './record-detail-helpers';

export {expectNothingCut};

// Both sides of each width where a layout can change, and the narrowest phone.
export const WIDTHS = [1280, 1025, 1024, 768, 767, 640, 639, 390, 320];

/** Serves a template with some of its sample text changed, to try long values. */
export async function useLongValues(page: Page, id: string, values: Record<string, string>) {
  await page.route(new RegExp(`/${id}/${id}\\.tsx(\\?t=\\d+)?$`), async route => {
    const response = await route.fetch();
    let body = await response.text();
    for (const [short, long] of Object.entries(values)) {
      expect(body, `the served template has "${short}"`).toContain(short);
      body = body.replaceAll(short, long);
    }
    await route.fulfill({response, body});
  });
}

// Loaded text with both kinds of line break, an empty line and what looks like
// Markdown and HTML. It is written as it stands inside a string of a served file.
export const BROKEN_TEXT = 'First line\\r\\nSecond line\\n\\nAfter an **empty** <b>line</b>';

/** The text shows the lines it was loaded with, and its marks as they are. */
export async function expectLinesKept(text: Locator) {
  await expect
    .poll(() => text.evaluate(el => (el as HTMLElement).innerText.replaceAll('\r', '')))
    .toBe('First line\nSecond line\n\nAfter an **empty** <b>line</b>');
}

/** At every width, each state and whatever `use` opens in it cuts no text off. */
export function testLayout(
  id: string,
  states: string[],
  long: Record<string, string>,
  use: (page: Page, state: string) => Promise<void> = async () => {},
) {
  for (const width of WIDTHS) {
    test(`nothing is cut off at ${width}px, with long values`, async ({page}) => {
      test.setTimeout(120_000);
      await page.setViewportSize({width, height: 760});
      await useLongValues(page, id, long);
      for (const state of states) {
        await page.goto(`/preview/${id}?state=${state}`);
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('heading').first()).toBeVisible();
        await expectNothingCut(page);
        await use(page, state);
        await expectNothingCut(page);
      }
    });
  }
}

// The rules of a new Vite project's demo stylesheet that reach a template, with
// its dark mode colours. A template is meant to stay readable if they stay.
export const HOST_STYLES = `
  :root {
    --text-h: #f3f4f6;
    --heading: system-ui, sans-serif;
    font: 18px/145% system-ui, sans-serif;
    letter-spacing: 0.18px;
    color: #9ca3af;
    background: #16171d;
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

/** Headings keep the theme's colour, on a background that is the template's own. */
export function testHostStylesheet(id: string, states: string[], long: Record<string, string>) {
  test('stays readable and uncut under the demo stylesheet of a new Vite project', async ({page}) => {
    test.setTimeout(120_000);
    await useLongValues(page, id, long);
    for (const width of [1280, 390]) {
      await page.setViewportSize({width, height: 760});
      for (const state of states) {
        await page.goto(`/preview/${id}?state=${state}`);
        const heading = page.getByRole('heading').first();
        await expect(heading).toBeVisible();
        const look = () =>
          heading.evaluate(h => {
            let box: Element | null = h;
            const clear = 'rgba(0, 0, 0, 0)';
            while (box && getComputedStyle(box).backgroundColor === clear) box = box.parentElement;
            return [getComputedStyle(h).color, box && getComputedStyle(box).backgroundColor];
          });
        const [colour] = await look();
        await page.addStyleTag({content: HOST_STYLES});
        // White is the theme's surface in light mode.
        expect(await look(), `${state} at ${width}px`).toEqual([colour, 'rgb(255, 255, 255)']);
        await expectNothingCut(page);
      }
    }
  });
}
