import {expect, test} from '@playwright/test';
import {expectNothingCut, useLongValues} from './layout-helpers';

// The gallery has no way to make the sign-in call fail, so the served sample is
// changed to reject.
const FAILS = {'password !== ': 'await Promise.reject(new Error("offline")) !== '};

for (const width of [1280, 320]) {
  test(`a failed sign-in keeps the focus and can be sent again at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 760});
    await useLongValues(page, 'sign-in', FAILS);
    await page.goto('/preview/sign-in');
    await page.getByLabel('Email').fill('sam@example.com');
    await page.getByLabel('Password').fill('secret');
    const button = page.getByRole('button', {name: 'Sign in'});
    const failure = page.getByRole('alert').filter({hasText: 'Could not sign in'});
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await button.press('Enter');
      await expect(button).toHaveAttribute('aria-busy', 'true');
      await expect(failure).toHaveCount(0);
      await expect(failure).toContainText('Check your connection, then try again.');
      await expect(button).not.toHaveAttribute('aria-busy', 'true');
      await expect(button).toBeFocused();
    }
    await expect(page.getByRole('main')).toHaveCount(1);
    await expectNothingCut(page);
  });
}
