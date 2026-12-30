import {expect, type Page} from '@playwright/test';

export const LONG_ORDER = {
  customer:
    'Featherstonehaugh-Cholmondeley Marine Engineering and Offshore Supply Partnership',
  email: 'purchasing.department.northharbour.embankment@featherstonehaughcholmondeley.example',
  total: '$1,284,500.00',
  address:
    'Unit 27, The Old Rope and Sail Works, 1184 North Harbour Embankment Road East, Harbour Town',
  instructions:
    'Ring the bell at the side gate and wait.\r\n\nReference HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH.',
};

const CHANGES = {
  long: {
    before: 'async function loadSampleOrder(',
    insert: `Object.assign(SAMPLE_ORDER, ${JSON.stringify(LONG_ORDER)});\n`,
  },
  'load-fails': {after: /async function loadSampleOrder\([^)]*\) \{/, insert: ''},
  'delete-fails': {after: /async function deleteSampleOrder\([^)]*\) \{/, insert: ''},
};
const FAILURE = '\nawait new Promise(done => setTimeout(done, 600)); throw new Error("offline");';

/**
 * Serves the template with its demo data or calls changed. The gallery has no
 * way to ask for long values or for a call that fails.
 */
export async function changeTemplate(page: Page, ...changes: (keyof typeof CHANGES)[]) {
  await page.route(/\/record-detail\/record-detail\.tsx(\?t=\d+)?$/, async route => {
    const response = await route.fetch();
    let body = await response.text();
    for (const name of changes) {
      const change = CHANGES[name];
      const changed =
        'before' in change
          ? body.replace(change.before, change.insert + change.before)
          : body.replace(change.after, found => found + FAILURE);
      expect(changed, `the served template takes "${name}"`).not.toBe(body);
      body = changed;
    }
    await route.fulfill({response, body});
  });
}

/** No text is cut off, hidden by the box around it or pushed off the side. */
export async function expectNothingCut(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const cut = await page.evaluate(() => {
    const found: string[] = [];
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width) found.push('the page scrolls sideways');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent!.trim();
      const parent = node.parentElement!;
      if (!text || parent.closest('[data-astryx-live-region], script, style')) continue;
      if (!parent.checkVisibility({visibilityProperty: true, opacityProperty: true})) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(rect => rect.width > 0);
      // Text for screen readers only sits in a box one pixel wide.
      let hidden = false;
      for (let box: Element | null = parent; box; box = box.parentElement) {
        const {width: w, height: h} = box.getBoundingClientRect();
        if (getComputedStyle(box).position === 'absolute' && w <= 1 && h <= 1) hidden = true;
      }
      if (hidden) continue;
      for (const rect of rects) {
        if (rect.left < -0.5 || rect.right > width + 0.5) found.push(`off the side: ${text}`);
        for (let box: Element | null = parent; box && box !== document.body; box = box.parentElement) {
          const style = getComputedStyle(box);
          const outer = box.getBoundingClientRect();
          if (style.overflowX !== 'visible' && (rect.left < outer.left - 0.5 || rect.right > outer.right + 0.5)) {
            found.push(`cut at the side: ${text}`);
          }
          if (/hidden|clip/.test(style.overflowY) && (rect.top < outer.top - 2 || rect.bottom > outer.bottom + 2)) {
            found.push(`cut above or below: ${text}`);
          }
        }
      }
    }
    return [...new Set(found)];
  });
  expect(cut).toEqual([]);
}
