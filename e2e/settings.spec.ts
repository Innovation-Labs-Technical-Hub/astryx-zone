import {expect, test, type Page} from '@playwright/test';
import {expectNothingCut} from './record-detail-helpers';

const STATES = [
  ['Normal', 'normal'],
  ['Loading', 'loading'],
  ['Error', 'error'],
];

const preview = (page: Page) => page.locator('iframe.stage').contentFrame();
type Root = Page | ReturnType<typeof preview>;

/** What only this state shows. */
async function expectState(page: Page, state: string) {
  const frame = preview(page);
  await expect(frame.getByRole('button', {name: 'Save'})).toHaveCount(state === 'normal' ? 1 : 0);
  await expect(frame.getByRole('textbox')).toHaveCount(state === 'normal' ? 2 : 0);
  await expect(frame.locator('[role="tabpanel"][aria-busy="true"]:visible')).toHaveCount(
    state === 'loading' ? 1 : 0,
  );
  await expect(frame.getByRole('tab')).toHaveCount(state === 'error' ? 0 : 2);
  await expect(frame.getByText('Settings could not be loaded').first()).toHaveCount(
    state === 'error' ? 1 : 0,
  );
  await expect(frame.getByRole('main')).toHaveCount(1);
}

const failure = (root: Root) => root.getByRole('alert').filter({hasText: 'Changes not saved'});
const tab = (root: Root, name: string) => root.getByRole('tab', {name});
const retry = (root: Root) => root.getByRole('button', {name: 'Try again'});
/** The notice at the corner, not the text kept for screen readers. */
const toast = (root: Root) => root.locator('[data-toast-id]').filter({hasText: 'Settings saved'});

for (const [label, state] of STATES) {
  test(`the ${label} picture and a new tab on its address show that state`, async ({
    page,
    context,
  }) => {
    await page.goto('/');
    const row = page.getByRole('region', {name: 'Settings'});
    await row.getByRole('listitem').filter({hasText: label}).click();
    await expect(page).toHaveURL(`/templates/settings?state=${state}`);
    await expectState(page, state);

    const other = await context.newPage();
    await other.goto(page.url());
    await expect(other.getByRole('radio', {name: label})).toBeChecked();
    await expectState(other, state);
  });
}

test('the state switch changes the running template', async ({page}) => {
  await page.goto('/templates/settings');
  for (const [label, state] of [...STATES, STATES[0]]) {
    await page.getByRole('radio', {name: label}).click();
    await expect(page).toHaveURL(`/templates/settings?state=${state}`);
    await expectState(page, state);
  }
});

test('"Try again" loads the settings and moves the state switch', async ({page}) => {
  await page.goto('/templates/settings?state=error');
  const frame = preview(page);
  await retry(frame).click();
  await expectState(page, 'loading');
  await expect(frame.getByRole('heading', {level: 1})).toBeFocused();
  await expectState(page, 'normal');
  await expect(page.getByRole('radio', {name: 'Normal'})).toBeChecked();
});

test('a saved profile is confirmed and still there after switching tabs', async ({page}) => {
  await page.goto('/templates/settings');
  const frame = preview(page);
  await frame.getByRole('textbox', {name: 'Name'}).fill('Ines Moreau');
  await frame.getByRole('textbox', {name: 'Email'}).fill('ines@moreau.example');
  await frame.getByRole('combobox', {name: 'Time zone'}).click();
  await frame.getByRole('option', {name: 'Tokyo (UTC+9)'}).click();
  await expect(frame.getByText('Unsaved changes')).toBeVisible();
  await frame.getByRole('button', {name: 'Save'}).click();
  await expect(toast(frame)).toBeVisible();
  await tab(frame, 'Notifications').click();
  await tab(frame, 'Profile').click();
  await expect(frame.getByRole('textbox', {name: 'Name'})).toHaveValue('Ines Moreau');
  await expect(frame.getByRole('textbox', {name: 'Email'})).toHaveValue('ines@moreau.example');
  await expect(frame.getByRole('combobox', {name: 'Time zone'})).toContainText('Tokyo (UTC+9)');
  await expect(frame.getByText('Unsaved changes')).toHaveCount(0);
});

test('a failed profile save and a failed switch can both be tried again', async ({page}) => {
  await page.goto('/preview/settings');
  const name = page.getByRole('textbox', {name: 'Name'});
  await name.fill('fail');
  await name.press('Enter');
  await expect(failure(page)).toContainText('Your changes in Profile are still here.');
  await expect(page.getByText('Not saved', {exact: true})).toBeVisible();
  await expect(name).toHaveValue('fail');
  await expect(toast(page)).toHaveCount(0);

  await tab(page, 'Notifications').click();
  await expect(failure(page)).toBeVisible();
  const weekly = page.getByRole('switch', {name: 'Weekly summary'});
  await weekly.click();
  await expect(failure(page)).toContainText('Profile and Notifications');
  await expect(weekly).toBeChecked();
  await expect(page.getByText('Not saved', {exact: true}).filter({visible: true})).toHaveCount(1);

  await retry(page).click();
  await expect(retry(page)).toHaveAttribute('aria-busy', 'true');
  await expect(retry(page)).not.toHaveAttribute('aria-busy', 'true');
  await expect(retry(page)).toBeFocused();

  await tab(page, 'Profile').click();
  await name.fill('Ines Moreau');
  await retry(page).click();
  await expect(failure(page)).toHaveCount(0);
  await expect(toast(page)).toBeVisible();
  await expect(page.getByRole('heading', {level: 1})).toBeFocused();
  await expect(name).toHaveValue('Ines Moreau');
  await tab(page, 'Notifications').click();
  await expect(weekly).toBeChecked();
  await expect(page.getByText('Not saved', {exact: true}).filter({visible: true})).toHaveCount(0);
});

test('a failed switch alone: kept, marked, seen from both tabs, then saved', async ({page}) => {
  await page.goto('/preview/settings');
  const name = page.getByRole('textbox', {name: 'Name'});
  await name.fill('fail');
  await tab(page, 'Notifications').click();
  const stock = page.getByRole('switch', {name: 'Low stock'});
  await stock.click();
  await expect(failure(page)).toContainText('Your changes in Notifications are still here.');
  await expect(stock).not.toBeChecked();
  await expect(stock).toHaveAccessibleDescription(/Not saved/);
  await tab(page, 'Profile').click();
  await expect(failure(page)).toBeVisible();
  await name.fill('Mai Tran');
  await retry(page).click();
  await expect(failure(page)).toHaveCount(0);
  await tab(page, 'Notifications').click();
  await expect(stock).not.toBeChecked();
});

test('a failed save takes away the "saved" message before it', async ({page}) => {
  await page.goto('/preview/settings');
  await page.getByRole('button', {name: 'Save'}).click();
  await expect(toast(page)).toBeVisible();
  await page.getByRole('textbox', {name: 'Name'}).fill('fail');
  await page.getByRole('button', {name: 'Save'}).click();
  await expect(failure(page)).toBeVisible();
  // Sooner than the message would leave by itself.
  await expect(toast(page)).toHaveCount(0, {timeout: 1000});
});

test('a refused profile takes away the "saved" message before it', async ({page}) => {
  await page.goto('/preview/settings');
  await page.getByRole('button', {name: 'Save'}).click();
  await expect(toast(page)).toBeVisible();
  await page.getByRole('textbox', {name: 'Name'}).fill('');
  await page.getByRole('button', {name: 'Save'}).click();
  await expect(page.getByText('Enter your name.').filter({visible: true}).first()).toBeVisible();
  // Sooner than the message would leave by itself.
  await expect(toast(page)).toHaveCount(0, {timeout: 1000});
});

test('a wrong email address is refused at the field, by the template and not the browser', async ({
  page,
}) => {
  await page.goto('/preview/settings');
  const email = page.getByRole('textbox', {name: 'Email'});
  await email.fill('mai.tran');
  await email.press('Enter');
  await expect(
    page.getByText('Enter an email address, like name@company.com.').filter({visible: true}).first(),
  ).toBeVisible();
  await expect(email).toBeFocused();
  await expect(email).toHaveValue('mai.tran');
});

test('the keyboard reaches both tabs, the switches and "Save"', async ({page}) => {
  await page.goto('/preview/settings');
  await expect(tab(page, 'Profile')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(tab(page, 'Profile')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'Notifications')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch', {name: 'New orders'})).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('switch', {name: 'New orders'})).not.toBeChecked();
  await expect(toast(page)).toBeVisible();
  await expect(page.getByRole('switch', {name: 'New orders'})).toBeFocused();
  await tab(page, 'Profile').click();
  await page.getByRole('combobox', {name: 'Time zone'}).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', {name: 'Time zone'})).toContainText('Berlin');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', {name: 'Save'})).toBeFocused();
});

const LONG = {
  name: 'Wilhelmina Alexandra Featherstonehaugh-Cholmondeley van der Westhuizen',
  email: 'purchasing.department.northharbour@featherstonehaughcholmondeley.example',
};

/** Serves the template with longer sample values than the gallery's. */
async function useLongValues(page: Page) {
  await page.route(/\/settings\/settings\.tsx(\?t=\d+)?$/, async route => {
    const response = await route.fetch();
    const served = await response.text();
    const body = served.replace(
      'async function loadSampleSettings(',
      found => `Object.assign(SAMPLE_SETTINGS, ${JSON.stringify(LONG)});\n${found}`,
    );
    expect(body, 'the served template takes long values').not.toBe(served);
    await route.fulfill({response, body});
  });
}

// The rules of a new Vite project's demo stylesheet that reach a template, with
// its dark mode colours.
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

for (const styles of ['without', 'under']) {
  // Both sides of each width where the layout changes, and the narrowest phone.
  for (const width of [1280, 1025, 1024, 768, 767, 640, 639, 390, 320]) {
    test.describe(`at ${width}px ${styles} the demo stylesheet`, () => {
      test.use({viewport: {width, height: 760}});

      async function open(page: Page, state: string) {
        await useLongValues(page);
        await page.goto(`/preview/settings?state=${state}`);
        if (styles === 'under') await page.addStyleTag({content: HOST_STYLES});
        await expect(page.getByRole('heading', {name: 'Settings'})).toBeVisible();
      }

      test('nothing is cut off while loading or after a failed load', async ({page}) => {
        await open(page, 'loading');
        await expectNothingCut(page);
        await tab(page, 'Notifications').click();
        await expectNothingCut(page);
        await open(page, 'error');
        await expectNothingCut(page);
      });

      test('nothing is cut off in either tab, with messages and marks', async ({page}) => {
        await open(page, 'normal');
        await expectNothingCut(page);
        await page.getByRole('textbox', {name: 'Name'}).fill('');
        await page.getByRole('textbox', {name: 'Email'}).fill('mai');
        await page.getByRole('button', {name: 'Save'}).click();
        await expectNothingCut(page);
        await page.getByRole('textbox', {name: 'Email'}).fill(LONG.email);
        await page.getByRole('textbox', {name: 'Name'}).fill(LONG.name);
        await page.getByRole('button', {name: 'Save'}).click();
        await expect(toast(page)).toBeVisible();
        await page.waitForTimeout(400);
        await expectNothingCut(page);
        await page.getByRole('textbox', {name: 'Name'}).fill('fail');
        await page.getByRole('button', {name: 'Save'}).click();
        await expect(failure(page)).toBeVisible();
        // The message of the save before is on its way out.
        await expect(toast(page)).toHaveCount(0);
        await expectNothingCut(page);
        await tab(page, 'Notifications').click();
        await page.getByRole('switch', {name: 'Weekly summary'}).click();
        await expect(failure(page)).toContainText('Profile and Notifications');
        await expectNothingCut(page);
      });
    });
  }
}

test('the title keeps the theme colour under the demo stylesheet', async ({page}) => {
  await page.goto('/preview/settings');
  const title = page.getByRole('heading', {name: 'Settings'});
  const color = () => title.evaluate(h => getComputedStyle(h).color);
  const themeColor = await color();
  await page.addStyleTag({content: HOST_STYLES});
  expect(await color()).toBe(themeColor);
});
