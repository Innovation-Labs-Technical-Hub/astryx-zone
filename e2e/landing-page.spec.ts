import {expect, test} from '@playwright/test';
import {testHostStylesheet, testLayout, useLongValues} from './layout-helpers';

const STATES = ['normal', 'missing', 'sending', 'error', 'done'];
const LONG = {
  'Harbour Supplies': 'FeatherstonehaughCholmondeleyMarineEngineeringAndOffshoreSupplyPartnership',
  'Made to last': 'FeatherstonehaughCholmondeleyHardwearingness',
  'mai.tran@example.com':
    'purchasingdepartmentnorthharbourembankment@featherstonehaughcholmondeley.example',
};

testLayout('landing-page', STATES, LONG);
testHostStylesheet('landing-page', STATES, LONG);

test('an address is joined with the keyboard, after one is refused', async ({page}) => {
  await page.goto('/preview/landing-page');
  const email = page.getByRole('textbox', {name: 'Email'});
  await page.getByRole('button', {name: 'Join the list'}).first().press('Enter');
  await expect(email).toBeFocused();
  await email.fill('mai@example.org');
  await email.press('Enter');
  await expect(email).toBeDisabled();
  await expect(page.getByText('We could not add that address.').first()).toBeVisible();
  await expect(email).toBeFocused();
  await email.fill('mai@example.com');
  await email.press('Enter');
  await expect(page.getByRole('button', {name: 'Use another address'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(email).toBeFocused();
  await expect(email).toHaveValue('');
});

test('a page with nothing offered still shows', async ({page}) => {
  // Each list a reader fills in is left empty in the file that is served.
  await useLongValues(page, 'landing-page', {'const FEATURES = [': 'const FEATURES = [], spare = ['});
  await page.goto('/preview/landing-page');
  await expect(page.getByRole('heading', {name: 'Good things for days by the water'})).toBeVisible();
});
