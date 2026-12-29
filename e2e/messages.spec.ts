import {expect, test, type Locator} from '@playwright/test';
import {testHostStylesheet, testLayout, useLongValues} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'error', 'unsent'];
const LONG = {
  'Saturday crew': 'Saturday crew FeatherstonehaughCholmondeleyMarineEngineering',
  'Ines Moreau': 'Ines Moreau FeatherstonehaughCholmondeleyVanDerWesthuizen',
  'I am running ten minutes late.': 'HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTHUNSENT',
  'Eight works.': 'HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTHWITHOUTANYSPACE eight works.',
};

testLayout('messages', STATES, LONG, async (page, state) => {
  // A narrow screen draws the conversation only once one is opened.
  const row = page.getByRole('button', {name: /Saturday crew/});
  if (state === 'normal' && (await row.count())) await row.click();
});
testHostStylesheet('messages', STATES, LONG);

// The contrast of two colours as painted, [red, green, blue], by the definition of WCAG.
function ratio(one: number[], other: number[]) {
  const light = (colour: number[]) => {
    const [r, g, b] = colour.map(v => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [high, low] = [light(one), light(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`my messages stand out from those of others, in ${scheme} mode`, async ({page}) => {
    await page.emulateMedia({colorScheme: scheme});
    await page.goto('/preview/messages');
    const look = (start: string) =>
      page.getByRole('log').getByText(start).evaluate(node => {
        // Painted on a canvas, so that any way of writing a colour becomes numbers. A
        // see-through fill is painted over what lies behind it, as on screen.
        const canvas = document.createElement('canvas').getContext('2d')!;
        const paint = (css: string) => {
          canvas.fillStyle = css;
          canvas.fillRect(0, 0, 1, 1);
          return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const fills: string[] = [];
        for (let box: Element | null = node; box; box = box.parentElement) {
          fills.unshift(getComputedStyle(box).backgroundColor);
        }
        let fill = paint('#fff');
        for (const css of fills) fill = paint(css);
        return {fill, text: paint(getComputedStyle(node).color)};
      });
    const mine = await look('Eight works.');
    const other = await look('Great. Can somebody');
    // 3:1 tells the two fills apart, 4.5:1 keeps each text readable.
    expect(ratio(mine.fill, other.fill)).toBeGreaterThan(3);
    expect(ratio(mine.text, mine.fill)).toBeGreaterThan(4.5);
    expect(ratio(other.text, other.fill)).toBeGreaterThan(4.5);
  });
}

test('a message fails and is sent again, with the keyboard', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('this will fail');
  await field.press('Enter');
  await page.getByRole('button', {name: 'Send again'}).press('Enter');
  await expect(field).toBeFocused();
  await expect(page.getByRole('button', {name: 'Send again'})).toBeVisible();
  await field.pressSequentially('See you');
  await field.press('Enter');
  await expect(page.getByRole('article', {name: 'You'}).filter({hasText: 'See you'})).toBeVisible();
});

test('a sender is named on screen in a group only', async ({page}) => {
  await page.goto('/preview/messages');
  // A name kept for screen readers is in a box of one pixel.
  const widths = (name: string) =>
    page
      .getByRole('log')
      .getByText(name, {exact: true})
      .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
  for (const width of await widths('Ines Moreau')) expect(width).toBeGreaterThan(40);
  for (const width of await widths('You')) expect(width).toBeLessThanOrEqual(1);
  await page.getByRole('button', {name: /Ines Moreau/}).click();
  const alone = await widths('Ines Moreau');
  expect(alone).toHaveLength(2);
  for (const width of alone) expect(width).toBeLessThanOrEqual(1);
});

for (const state of ['normal', 'unsent']) {
  test(`a page with no sample conversations still shows when opened as ${state}`, async ({page}) => {
    // The list a reader fills in is left empty in the file that is served.
    await useLongValues(page, 'messages', {
      'const SAMPLE_THREADS = [': 'const SAMPLE_THREADS = [], spare = [',
    });
    await page.goto(`/preview/messages?state=${state}`);
    await expect(page.getByRole('heading', {name: 'No conversations yet'})).toBeVisible();
  });
}

// A browser without a screen cannot switch windows. These send the box what the
// browser sends it then: the focus events, with the box still the focused one.
const leaveWindow = (field: Locator) =>
  field.evaluate(box => box.dispatchEvent(new FocusEvent('focusout', {bubbles: true})));
const returnToWindow = (field: Locator) =>
  field.evaluate(box => box.dispatchEvent(new FocusEvent('focusin', {bubbles: true})));

test('typing goes after a draft that was restored', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('half');
  await page.getByRole('button', {name: /Sam Okafor/}).click();
  await page.getByRole('button', {name: /Saturday crew/}).click();
  await field.focus();
  await page.keyboard.type(' done');
  await expect(field).toHaveText('half done');
  // A place taken inside the text is kept when the focus leaves and comes back.
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowLeft');
  await field.blur();
  await field.focus();
  await page.keyboard.type(' not');
  await expect(field).toHaveText('half not done');
});

test('typing goes after a draft when "Send again" is pressed first', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('this will fail');
  await field.press('Enter');
  await expect(page.getByRole('button', {name: 'Send again'})).toBeVisible();
  await field.pressSequentially('half');
  // Also when the window was left before moving on.
  await leaveWindow(field);
  await returnToWindow(field);
  await page.getByRole('button', {name: /Sam Okafor/}).click();
  await page.getByRole('button', {name: /Saturday crew/}).click();
  await page.getByRole('button', {name: 'Send again'}).click();
  await page.keyboard.type(' done');
  await expect(field).toHaveText('half done');
});

test('leaving the window and coming back keeps the cursor and the selection', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('half done');
  await page.keyboard.press('Home');
  await leaveWindow(field);
  await returnToWindow(field);
  await page.keyboard.type('X');
  await expect(field).toHaveText('Xhalf done');

  await page.keyboard.press('Control+a');
  await leaveWindow(field);
  await returnToWindow(field);
  await page.keyboard.type('Y');
  await expect(field).toHaveText('Y');

  // Another conversation after leaving the window: its draft, restored, still
  // takes typing at its end.
  await leaveWindow(field);
  await returnToWindow(field);
  await page.getByRole('button', {name: /Sam Okafor/}).click();
  // Its own draft is empty.
  await field.focus();
  await page.keyboard.type('new');
  await expect(field).toHaveText('new');
  await leaveWindow(field);
  await page.getByRole('button', {name: /Saturday crew/}).click();
  await field.focus();
  await page.keyboard.type(' done');
  await expect(field).toHaveText('Y done');
});

test('a restored draft of two lines takes typing at its end, by Tab and by click', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('one');
  await field.press('Shift+Enter');
  await field.pressSequentially('two');
  const away = async () => {
    await page.getByRole('button', {name: /Sam Okafor/}).click();
    await page.getByRole('button', {name: /Saturday crew/}).click();
  };
  await away();
  for (let i = 0; i < 20 && !(await field.evaluate(box => box === document.activeElement)); i += 1) {
    await page.keyboard.press('Tab');
  }
  await page.keyboard.type('!');
  expect(await field.innerText()).toBe('one\ntwo!');
  await away();
  await field.click();
  await page.keyboard.type('?');
  expect(await field.innerText()).toBe('one\ntwo!?');
});

test('a draft left for another control takes typing at its end when focused again', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('half done');
  await page.getByRole('textbox', {name: 'Search conversations'}).click();
  await field.focus();
  await page.keyboard.type('X');
  await expect(field).toHaveText('half doneX');
});

test('a place in a draft is kept after a visit to the send button', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('half done');
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  await expect(field).not.toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(field).toBeFocused();
  await page.keyboard.type(' not');
  await expect(field).toHaveText('half not done');
});

test('two lines stay two lines, and "Send again" sits below its bubble', async ({page}) => {
  await page.goto('/preview/messages');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.pressSequentially('this will fail');
  await field.press('Shift+Enter');
  await field.pressSequentially('second line');
  await field.press('Enter');
  const again = page.getByRole('button', {name: 'Send again'});
  await expect(again).toBeVisible();
  const text = page.getByRole('log').getByText('this will fail', {exact: false});
  const bubble = await text.evaluate(node => {
    let box: Element = node;
    while (getComputedStyle(box).backgroundColor === 'rgba(0, 0, 0, 0)') box = box.parentElement!;
    return {shown: (node as HTMLElement).innerText, bottom: box.getBoundingClientRect().bottom};
  });
  expect(bubble.shown).toContain('this will fail\nsecond line');
  expect((await again.boundingBox())!.y).toBeGreaterThanOrEqual(bubble.bottom);
});
