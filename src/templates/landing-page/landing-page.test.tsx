import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import LandingPage, {type LandingPageProps} from './landing-page';

function setup(props: LandingPageProps = {}) {
  const onStateChange = vi.fn();
  render(
    <StrictMode>
      <LandingPage onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange};
}

const email = () => screen.getByRole('textbox', {name: 'Email'});
const header = () => screen.getAllByRole('button', {name: 'Join the list'})[0];
const submit = () => screen.getAllByRole('button', {name: 'Join the list'})[1];
const says = (text: string) => screen.queryByText(text, ON_PAGE);
const MISSING = 'Enter an email address, like name@example.com.';

describe('Landing page', () => {
  it('asks for an address when there is none or it is not one, and sends nothing', async () => {
    const join = vi.fn();
    const {user, onStateChange} = setup({join});
    await user.click(submit());
    expect(says(MISSING)).not.toBeNull();
    expect(email()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('missing');
    await user.type(email(), 'mai');
    expect(says(MISSING)).toBeNull();
    await user.click(submit());
    expect(says(MISSING)).not.toBeNull();
    expect(join).not.toHaveBeenCalled();
  });

  it('holds the field while it sends, then thanks for the address that was sent', async () => {
    const join = manual<[string], void>();
    const {user, onStateChange} = setup({join: join.call});
    await user.type(email(), ' mai@example.com {Enter}');
    expect(join.calls.map(call => call.args)).toEqual([['mai@example.com']]);
    expect(email()).toBeDisabled();
    expect(header()).toHaveAttribute('aria-disabled', 'true');
    expect(onStateChange).toHaveBeenLastCalledWith('sending');
    await act(async () => join.calls[0].resolve());
    expect(says('Thank you. We will write to mai@example.com.')).not.toBeNull();
    expect(says('This is a demo, so nothing was sent and nothing will arrive.')).not.toBeNull();
    await vi.waitFor(() => expect(announced()).toContain('You are on the list. This is a demo, so nothing was sent.'));
    expect(screen.queryByRole('button', {name: 'Join the list'})).toBeNull();
    const again = screen.getByRole('button', {name: 'Use another address'});
    expect(again).toHaveFocus();
    await user.click(again);
    expect(email()).toHaveValue('');
    expect(email()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('shows why an address was refused until it is changed', async () => {
    const join = manual<[string], void>();
    const {user} = setup({join: join.call});
    await user.type(email(), 'mai@example.com{Enter}');
    await act(async () => join.calls[0].reject(new Error('That address is already on the list.')));
    expect(notice('That address is already on the list.')).toBeTruthy();
    expect(email()).toHaveValue('mai@example.com');
    await user.type(email(), 'x');
    expect(notice('That address is already on the list.')).toBeFalsy();
  });

  it('sends once, and drops an old refusal on the next try', async () => {
    const join = manual<[string], void>();
    const {user} = setup({join: join.call});
    await user.type(email(), 'mai@example.com{Enter}');
    await user.click(submit());
    expect(join.calls).toHaveLength(1);
    await act(async () => join.calls[0].reject(new Error('No.')));
    await user.click(submit());
    expect(notice('No.')).toBeFalsy();
  });

  it('leaves the focus where the reader has put it', async () => {
    const join = manual<[string], void>();
    const {user} = setup({join: join.call});
    const elsewhere = document.body.appendChild(document.createElement('button'));
    await user.type(email(), 'mai@example.com{Enter}');
    elsewhere.focus();
    await act(async () => join.calls[0].resolve());
    expect(elsewhere).toHaveFocus();
    elsewhere.remove();
  });

  it('gives its own reason when the refusal has none', async () => {
    const join = manual<[string], void>();
    const {user} = setup({join: join.call});
    await user.type(email(), 'mai@example.com{Enter}');
    await act(async () => join.calls[0].reject(new Error('')));
    expect(notice('We could not add that address. Try again in a moment.')).toBeTruthy();
  });

  it('takes the reader to the field from the top of the page', async () => {
    // jsdom does not scroll, and has no such method.
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const {user} = setup();
    await user.click(header());
    expect(email()).toHaveFocus();
    expect(scroll).toHaveBeenCalledWith({block: 'center'});
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });
});

describe('Landing page, what it offers', () => {
  it('shows each thing that is offered', () => {
    render(<LandingPage />);
    expect(screen.getAllByRole('heading', {level: 2})).toHaveLength(3);
    expect(says('Send it back unused and we refund it in full.')).not.toBeNull();
    expect(screen.getByRole('img', {name: /rope, a deck lamp and an enamel mug/})).toBeVisible();
  });
});
