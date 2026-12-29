import {expect, test, type Page} from '@playwright/test';
import {expectNothingCut, testHostStylesheet, testLayout} from './layout-helpers';

const STATES = ['normal', 'missing', 'creating', 'error', 'done'];
const LONG = {
  'Harbour Supplies': 'FeatherstonehaughCholmondeleyMarineEngineeringAndOffshoreSupply',
  'harbour-supplies': 'featherstonehaughcholmondeleymarineengineeringandoffshoresupply',
  'ines@example.com': 'purchasing.department.northharbour.embankment@featherstonehaughcholmondeley.example',
};

const next = (page: Page) => page.getByRole('button', {name: 'Next'}).click();

async function toReview(page: Page, name: string) {
  await page.getByRole('textbox', {name: /^Workspace name/}).fill(name);
  await page.getByRole('textbox', {name: /^Workspace URL/}).fill(name.toLowerCase());
  await next(page);
  await expectNothingCut(page);
  const invites = page.getByRole('textbox', {name: /^Email addresses/});
  await invites.fill('HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTHWITHOUTANADDRESS');
  await next(page);
  await expectNothingCut(page);
  await invites.fill('a@x.example b@x.example c@x.example');
  await next(page);
  // Too many people for the free plan.
  await page.getByRole('radio', {name: /^Free/}).check();
  await next(page);
  await expect(page.getByText(/^Free holds 3 people/).first()).toBeVisible();
  await expectNothingCut(page);
  await page.getByRole('radio', {name: /^Team/}).check();
  await next(page);
}

testLayout('setup-wizard', STATES, LONG, async (page, state) => {
  if (state !== 'normal') return;
  // A long name and address with nowhere to break, typed, up to the done screen.
  const name = 'Featherstonehaughcholmondeleymarineengineeringandoffshoresupply';
  await page.getByRole('textbox', {name: /^Workspace name/}).fill(name);
  await page.getByRole('textbox', {name: /^Workspace URL/}).fill(name.toLowerCase());
  await expectNothingCut(page);
  await toReview(page, name);
  // The error of the terms, which only a mistake draws.
  await page.getByRole('button', {name: 'Create workspace'}).click();
  await expect(page.getByText('Accept the terms to create the workspace.').first()).toBeVisible();
  await expectNothingCut(page);
  await page.getByRole('checkbox', {name: 'I accept the terms of service'}).check();
  await page.getByRole('button', {name: 'Create workspace'}).click();
  await expect(page.getByRole('heading', {level: 1, name: `${name} is ready`})).toBeVisible();
});
testHostStylesheet('setup-wizard', STATES, LONG);

test('a workspace is set up with the keyboard, and a taken address is refused', async ({page}) => {
  await page.goto('/preview/setup-wizard');
  await page.getByRole('textbox', {name: /^Workspace name/}).fill('Harbour');
  await page.getByRole('textbox', {name: /^Workspace URL/}).fill('taken');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', {name: 'Invite your team'})).toBeFocused();
  await page.getByRole('button', {name: 'Next'}).press('Enter');
  await page.getByRole('button', {name: 'Next'}).press('Enter');
  await page.getByRole('checkbox', {name: 'I accept the terms of service'}).press('Space');
  await page.getByRole('button', {name: 'Create workspace'}).press('Enter');
  await expect(page.getByRole('checkbox')).toBeDisabled();
  await expect(page.getByText('That workspace URL is taken. Choose another one.').first()).toBeVisible();

  for (let step = 0; step < 3; step += 1) await page.getByRole('button', {name: 'Back'}).click();
  await page.getByRole('textbox', {name: /^Workspace URL/}).fill('free');
  await next(page);
  await next(page);
  await next(page);
  await page.getByRole('button', {name: 'Create workspace'}).click();
  await expect(page.getByRole('heading', {level: 1, name: 'Harbour is ready'})).toBeFocused();
});
