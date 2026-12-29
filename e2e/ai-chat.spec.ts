import {expect, test} from '@playwright/test';
import {testHostStylesheet, testLayout, useLongValues} from './layout-helpers';

const STATES = ['normal', 'empty', 'replying', 'error'];
const LONG = {
  'Three things:': 'HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTHWITHOUTANYSPACE three things:',
  'How do I clean an enamel mug?':
    'How do I clean an enamel mug HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTHWITHCOLDCOFFEE?',
  'Deck helper': 'Deck helper FeatherstonehaughCholmondeleyMarineAssistant',
  'Can you check the tide times for Saturday?':
    'Can you check the tide times for HARBOURSIDEDELIVERYBAYNUMBERTWENTYSEVENNORTH on Saturday?',
};

testLayout('ai-chat', STATES, LONG);
testHostStylesheet('ai-chat', STATES, LONG);

test('a message is asked with the keyboard, fails, and a new chat starts', async ({page}) => {
  await page.goto('/preview/ai-chat?state=empty');
  await page.getByRole('button', {name: 'How do I clean an enamel mug?'}).press('Enter');
  const field = page.getByRole('textbox', {name: 'Message input'});
  await expect(field).toBeFocused();
  await expect(page.getByText(/this is a made-up reply/i).first()).toBeVisible();
  await field.pressSequentially('please fail');
  await field.press('Enter');
  await expect(page.getByText('No reply came').first()).toBeVisible();
  await page.getByRole('button', {name: 'Try again'}).press('Enter');
  await expect(field).toBeFocused();
  await page.getByRole('button', {name: 'New chat'}).click();
  await expect(page.getByRole('heading', {name: 'What can I help with?'})).toBeVisible();
});

test('a suggestion button keeps the size of a button', async ({page}) => {
  await page.goto('/preview/ai-chat?state=empty');
  const height = async (name: string) =>
    Math.round((await page.getByRole('button', {name}).boundingBox())!.height);
  expect(await height('How do I clean an enamel mug?')).toBe(await height('New chat'));
});

test('a page with no sample conversation and no suggestions still shows', async ({page}) => {
  // Each list a reader fills in is left empty in the file that is served.
  await useLongValues(page, 'ai-chat', {
    'const SAMPLE_MESSAGES = [': 'const SAMPLE_MESSAGES = [], spareMessages = [',
    'const SUGGESTIONS = [': 'const SUGGESTIONS = [], spareSuggestions = [',
  });
  await page.goto('/preview/ai-chat');
  await expect(page.getByRole('heading', {name: 'What can I help with?'})).toBeVisible();
});

test('a reply that names a picture sends no request for it', async ({page}) => {
  const asked: string[] = [];
  await page.route(/probe\.invalid/, route => {
    asked.push(route.request().url());
    return route.abort();
  });
  await page.goto('/preview/ai-chat?state=empty');
  // The sample reply repeats the question, so the reply holds these as Markdown.
  const field = page.getByRole('textbox', {name: 'Message input'});
  await field.fill('![a](https://probe.invalid/a) [![b](https://probe.invalid/b)](#)');
  await field.press('Enter');
  await expect(page.getByRole('log').getByText('A real helper would answer here', {exact: false})).toBeVisible();
  await expect(page.getByRole('log').getByText('[a]').last()).toBeVisible();
  expect(asked).toEqual([]);
});
