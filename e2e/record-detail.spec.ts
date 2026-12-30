import {expect, test, type Page} from '@playwright/test';
import {BROKEN_TEXT, expectLinesKept, useLongValues} from './layout-helpers';
import {changeTemplate, expectNothingCut, LONG_ORDER} from './record-detail-helpers';

const STATES = [
  ['Normal', 'normal'],
  ['Loading', 'loading'],
  ['Empty', 'empty'],
  ['Error', 'error'],
];

const preview = (page: Page) => page.locator('iframe.stage').contentFrame();

/** What only this state shows. */
async function expectState(page: Page, state: string) {
  const frame = preview(page);
  const count = (when: boolean) => (when ? 1 : 0);
  await expect(frame.getByRole('button', {name: 'Delete', exact: true})).toHaveCount(
    count(state === 'normal'),
  );
  await expect(frame.locator('[aria-busy="true"] dl')).toHaveCount(state === 'loading' ? 2 : 0);
  await expect(frame.getByRole('heading', {name: 'Order not found'})).toHaveCount(
    count(state === 'empty'),
  );
  await expect(frame.getByText('Order could not be loaded')).toHaveCount(count(state === 'error'));
  await expect(frame.getByRole('heading', {name: 'Order HS-1062', exact: true})).toHaveCount(
    count(state !== 'empty'),
  );
}

for (const [label, state] of STATES) {
  test(`the ${label} picture and a new tab on its address show that state`, async ({
    page,
    context,
  }) => {
    await page.goto('/');
    const row = page.getByRole('region', {name: 'Record detail'});
    await row.getByRole('listitem').filter({hasText: label}).click();
    await expect(page).toHaveURL(`/templates/record-detail?state=${state}`);
    await expectState(page, state);

    const tab = await context.newPage();
    await tab.goto(page.url());
    await expect(tab.getByRole('radio', {name: label})).toBeChecked();
    await expectState(tab, state);
  });
}

test('the state switch changes the running template', async ({page}) => {
  await page.goto('/templates/record-detail');
  for (const [label, state] of [...STATES, STATES[0]]) {
    await page.getByRole('radio', {name: label}).click();
    await expect(page).toHaveURL(`/templates/record-detail?state=${state}`);
    await expectState(page, state);
  }
});

test('"Try again" brings the order without ever saying it is not found', async ({page}) => {
  await page.goto('/templates/record-detail?state=error');
  const frame = preview(page);
  const body = frame.locator('body');
  await body.evaluate(element => {
    new MutationObserver(() => {
      const headings = [...element.querySelectorAll('h1, h2, h3')];
      if (headings.some(h => h.textContent === 'Order not found')) element.dataset.seen = 'yes';
    }).observe(element, {subtree: true, childList: true, characterData: true});
  });
  await frame.getByRole('button', {name: 'Try again'}).click();
  await expectState(page, 'loading');
  await expect(frame.getByRole('heading', {level: 1})).toBeFocused();
  await expectState(page, 'normal');
  await expect(page.getByRole('radio', {name: 'Normal'})).toBeChecked();
  await expect(body).not.toHaveAttribute('data-seen', 'yes');
});

test('a retry that fails again shows the error again, never "not found"', async ({page}) => {
  await changeTemplate(page, 'load-fails');
  await page.goto('/preview/record-detail?state=error');
  await page.getByRole('button', {name: 'Try again'}).click();
  await expect(page.locator('[aria-busy="true"] dl')).toHaveCount(2);
  await expect(page.getByRole('heading', {name: 'Order not found'})).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Try again'})).toBeVisible();
  await expect(page.getByRole('heading', {level: 1})).toBeFocused();
  await expect(page.getByRole('heading', {name: 'Order not found'})).toHaveCount(0);
});

test('delete: cancel changes nothing, confirm empties the page', async ({page}) => {
  await page.goto('/templates/record-detail');
  const frame = preview(page);
  const remove = frame.getByRole('button', {name: 'Delete', exact: true});
  const dialog = frame.getByRole('alertdialog');

  await remove.click();
  await expect(dialog.getByRole('button', {name: 'Cancel'})).toBeFocused();
  await dialog.getByRole('button', {name: 'Cancel'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();

  await remove.press('Enter');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expectState(page, 'normal');
  await expect(frame.getByText('Order HS-1062 deleted')).toHaveCount(0);

  await remove.click();
  // A click outside the dialog does not close it.
  await page.locator('iframe.stage').click({position: {x: 5, y: 5}});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', {name: 'Delete order'}).click();
  await expectState(page, 'empty');
  await expect(frame.getByText('Order HS-1062 deleted').first()).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(frame.locator('[tabindex="-1"]:focus')).toContainText('Order not found');
  await page.keyboard.press('Tab');
  await expect(frame.getByRole('link', {name: 'See all orders'})).toBeFocused();
  await expect(page.getByRole('radio', {name: 'Empty'})).toBeChecked();
  await expect(page).toHaveURL('/templates/record-detail?state=empty');

  await page.getByRole('radio', {name: 'Normal'}).click();
  await expectState(page, 'normal');
  await expect(frame.getByText('Order HS-1062 deleted')).toHaveCount(0);
});

test('a field value keeps the line breaks it was loaded with', async ({page}) => {
  await useLongValues(page, 'record-detail', {'14 Quay Street, Harbour Town': BROKEN_TEXT});
  await page.goto('/preview/record-detail');
  await expectLinesKept(page.getByText('First line'));
});

/** Opens the dialog, confirms, then tries every way out while the deletion runs. */
async function tryToLeaveWhileDeleting(page: Page) {
  await page.goto('/preview/record-detail');
  await page.getByRole('button', {name: 'Delete', exact: true}).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', {name: 'Delete order'}).click();
  // A browser may close a dialog by itself when Escape is pressed again.
  for (let presses = 0; presses < 3; presses++) await page.keyboard.press('Escape');
  await dialog.getByRole('button', {name: 'Cancel'}).click();
  await page.keyboard.press('Escape');
  // The button says it is busy, so only a forced click presses it.
  await dialog.getByRole('button', {name: /Delete order/}).click({force: true});
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(element => (element as HTMLDialogElement).open)).toBe(true);
  await expect(page.getByText('Order HS-1062 deleted')).toHaveCount(0);
  await expect(page.getByRole('heading', {name: 'Order not found'})).toBeVisible();
  await expect(dialog).toHaveCount(0);
}

test('Cancel and Escape are ignored while the deletion runs', async ({page}) => {
  await tryToLeaveWhileDeleting(page);
});

test('a failed deletion keeps the order and says nothing was changed', async ({page}) => {
  await changeTemplate(page, 'delete-fails');
  await page.goto('/preview/record-detail');
  const remove = page.getByRole('button', {name: 'Delete', exact: true});
  await remove.click();
  await page.getByRole('alertdialog').getByRole('button', {name: 'Delete order'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'could not be deleted'})).toContainText(
    'Nothing was changed. Choose Delete to try again.',
  );
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText('Osei & Daughters')).toBeVisible();
  await expect(page.getByText('Order HS-1062 deleted')).toHaveCount(0);
  await expect(remove).toBeFocused();
});

test.describe('on a touch phone', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

  test('the focus starts on Cancel and ends on "Order not found"', async ({page}) => {
    await page.goto('/preview/record-detail');
    const remove = page.getByRole('button', {name: 'Delete', exact: true});
    const dialog = page.getByRole('alertdialog');
    await remove.tap();
    await expect(dialog.getByRole('button', {name: 'Cancel'})).toBeFocused();
    await dialog.getByRole('button', {name: 'Cancel'}).tap();
    await expect(dialog).toHaveCount(0);
    await expect(remove).toBeFocused();
    await remove.tap();
    await dialog.getByRole('button', {name: 'Delete order'}).tap();
    await expect(page.getByText('Order HS-1062 deleted').first()).toBeVisible();
    await expect(dialog).toHaveCount(0);
    // Time for anything that moves the focus after the dialog has gone.
    await page.waitForTimeout(800);
    await expect(page.locator('[tabindex="-1"]:focus')).toContainText('Order not found');
  });

  test('Cancel is ignored while the deletion runs', async ({page}) => {
    await tryToLeaveWhileDeleting(page);
  });
});

// Every layout there is, at both sides of each width where it changes, holding
// values far longer than the sample's.
for (const width of [1280, 1025, 1024, 640, 639, 390, 320]) {
  test.describe(`at ${width}px`, () => {
    test.use({viewport: {width, height: 760}});

    for (const [, state] of STATES) {
      test(`nothing is cut off in ${state}`, async ({page}) => {
        await changeTemplate(page, 'long');
        await page.goto(`/preview/record-detail?state=${state}`);
        await expect(page.getByRole('heading').first()).toBeVisible();
        if (state === 'normal') await expect(page.getByText(LONG_ORDER.address)).toBeVisible();
        await expectNothingCut(page);
      });
    }

    test('nothing is cut off in the dialog, the message or the failure notice', async ({page}) => {
      await changeTemplate(page, 'long', 'delete-fails');
      await page.goto('/preview/record-detail');
      await page.getByRole('button', {name: 'Delete', exact: true}).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await page.waitForTimeout(500);
      await expectNothingCut(page);
      await page.getByRole('alertdialog').getByRole('button', {name: 'Delete order'}).click();
      await expect(page.getByText('Order could not be deleted').first()).toBeVisible();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expectNothingCut(page);
    });

    test('nothing is cut off after a deletion', async ({page}) => {
      await page.goto('/preview/record-detail');
      await page.getByRole('button', {name: 'Delete', exact: true}).click();
      await page.getByRole('alertdialog').getByRole('button', {name: 'Delete order'}).click();
      await expect(page.getByText('Order HS-1062 deleted').first()).toBeVisible();
      await page.waitForTimeout(500);
      await expectNothingCut(page);
    });
  });
}
