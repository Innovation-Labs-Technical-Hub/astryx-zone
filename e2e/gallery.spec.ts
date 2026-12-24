import {expect, test} from '@playwright/test';

const PICTURES = [
  ['Normal', 'normal'],
  ['Submitting', 'submitting'],
  ['Empty password', 'empty-password'],
  ['Refused', 'refused'],
];

for (const [label, state] of PICTURES) {
  test(`clicking the ${label} picture opens that state`, async ({page}) => {
    await page.goto('/');
    const row = page.getByRole('region', {name: 'Sign in'});
    await row.getByRole('listitem').filter({hasText: label}).click();
    await expect(page).toHaveURL(`/templates/sign-in?state=${state}`);
    await expect(page.getByRole('radio', {name: label})).toBeChecked();
  });
}
