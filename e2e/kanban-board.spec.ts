import {expect, test, type Page} from '@playwright/test';
import {
  BROKEN_TEXT,
  expectLinesKept,
  expectNothingCut,
  testHostStylesheet,
  testLayout,
  useLongValues,
} from './layout-helpers';

const STATES = ['normal', 'loading', 'empty', 'error'];
const LONG = {
  'Write the weekly update': 'Write the update for Featherstonehaugh-Cholmondeley and every partner of theirs',
  'Forty rolls, paper based.': 'Reference\\r\\n\\nHARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH.',
  'In review': 'Waiting for somebody to review it',
};

testLayout('kanban-board', STATES, LONG, async (page, state) => {
  if (state !== 'normal' && state !== 'empty') return;
  await page.getByRole('button', {name: state === 'empty' ? 'Add the first task' : 'Add task'}).click();
  await page.getByRole('button', {name: 'Add to To do'}).click();
  await expect(page.getByText('Enter a title.').first()).toBeVisible();
  await expectNothingCut(page);
});
testHostStylesheet('kanban-board', STATES, LONG);

const column = (page: Page, name: string) => page.getByRole('region', {name});
const task = (page: Page, id: string) => page.locator(`[data-task="${id}"]`);

test('a card note keeps the line breaks it was loaded with', async ({page}) => {
  await useLongValues(page, 'kanban-board', {'Goals, scope and what done looks like.': BROKEN_TEXT});
  await page.goto('/preview/kanban-board');
  await expectLinesKept(task(page, 'T-101').getByText('First line'));
});

test('a card is dragged to another column with the mouse', async ({page}) => {
  await page.goto('/preview/kanban-board');
  await task(page, 'T-101').dragTo(column(page, 'In review'));
  await expect(column(page, 'In review').locator('[data-task="T-101"]')).toBeVisible();
  await expect(column(page, 'To do').locator('[data-task="T-101"]')).toHaveCount(0);
  await expect(task(page, 'T-101')).toBeFocused();
});

test('a card is moved and a task added with the keyboard alone', async ({page}) => {
  await page.goto('/preview/kanban-board');
  await page.getByRole('button', {name: 'Move T-101'}).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', {name: 'Move to Done'}).press('Enter');
  await expect(column(page, 'Done').locator('[data-task="T-101"]')).toBeVisible();
  await expect(task(page, 'T-101')).toBeFocused();

  await page.getByRole('button', {name: 'Add task'}).press('Enter');
  await expect(page.getByRole('textbox', {name: 'Title of the new task'})).toBeFocused();
  await page.keyboard.type('Count the crates');
  await page.keyboard.press('Enter');
  await expect(column(page, 'To do').locator('[data-task="T-108"]')).toBeFocused();
});
