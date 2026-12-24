import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import SignIn, {type SignInState} from './sign-in';

const DONE = 'Signed in. This is a demo, so nothing happens next.';
const REFUSED = 'The email or password is wrong. Check both and try again.';
const SAMPLE = 'mai.tran@example.com';

const email = () => screen.getByLabelText<HTMLInputElement>('Email');
const password = () => screen.getByLabelText<HTMLInputElement>('Password');
const button = () => screen.getByRole('button', {name: /sign in/i});

function setup(initialState?: SignInState) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <SignIn initialState={initialState} onStateChange={onStateChange} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

describe('Sign in', () => {
  it('works with no props and starts empty', () => {
    render(<SignIn />);
    expect(screen.getByRole('heading', {name: 'Sign in'})).toBeVisible();
    expect(email()).toHaveValue('');
    expect(password()).toHaveValue('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(email()).not.toHaveAttribute('readonly');
  });

  it("keeps the title in the theme's text colour under a host page's heading styles", () => {
    render(<SignIn />);
    expect(screen.getByRole('heading', {name: 'Sign in'}).style.color).toBe(
      'var(--color-text-primary)',
    );
  });

  it('shows the submitting state with fields that cannot be edited', () => {
    setup('submitting');
    expect(email()).toHaveValue(SAMPLE);
    expect(email()).toHaveAttribute('readonly');
    expect(password()).toHaveAttribute('readonly');
    expect(button()).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty password state without taking focus', () => {
    setup('empty-password');
    expect(email()).toHaveValue(SAMPLE);
    expect(password()).toHaveAttribute('aria-invalid', 'true');
    expect(password()).toHaveAccessibleDescription('Enter your password.');
    expect(document.body).toHaveFocus();
  });

  it('shows the refused state with no field marked and without taking focus', () => {
    setup('refused');
    expect(email()).toHaveValue(SAMPLE);
    expect(password()).toHaveValue('');
    expect(password()).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('Sign-in failed').closest('[role="alert"]')).not.toBeNull();
    expect(screen.getByText(REFUSED)).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('puts an error at the password field, keeps the email and clears on typing', async () => {
    const {user, onStateChange} = setup();
    await user.type(email(), 'sam@example.com');
    await user.click(button());
    expect(password()).toHaveAccessibleDescription('Enter your password.');
    expect(password()).toHaveAttribute('aria-invalid', 'true');
    expect(password()).toHaveFocus();
    expect(email()).toHaveValue('sam@example.com');
    expect(onStateChange).toHaveBeenLastCalledWith('empty-password');

    await user.type(password(), 'a');
    expect(password()).not.toHaveAttribute('aria-invalid');
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('marks both fields and focuses the email when both are empty', async () => {
    const {user} = setup();
    await user.click(button());
    expect(email()).toHaveAccessibleDescription('Enter your email.');
    expect(password()).toHaveAccessibleDescription('Enter your password.');
    expect(email()).toHaveFocus();
  });

  it('asks for an email that is only spaces and keeps the password', async () => {
    const {user, onStateChange} = setup();
    await user.type(email(), '   ');
    await user.type(password(), 'secret');
    await user.click(button());
    expect(email()).toHaveAccessibleDescription('Enter your email.');
    expect(password()).toHaveValue('secret');
    expect(email()).toHaveFocus();
    expect(onStateChange).not.toHaveBeenCalledWith('submitting');

    await user.type(email(), 'a');
    expect(email()).not.toHaveAttribute('aria-invalid');
  });

  it('refuses the password "wrong", clears it and focuses it', async () => {
    const {user, onStateChange} = setup();
    await user.type(email(), 'sam@example.com');
    await user.type(password(), 'wrong{Enter}');
    expect(onStateChange).toHaveBeenLastCalledWith('submitting');
    expect(await screen.findByText(REFUSED, {}, {timeout: 4000})).toBeVisible();
    expect(email()).toHaveValue('sam@example.com');
    expect(password()).toHaveValue('');
    expect(password()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('refused');
  });

  it('shows a short message after a successful sign-in and keeps the text', async () => {
    const {user, onStateChange} = setup();
    await user.type(email(), 'sam@example.com');
    await user.type(password(), 'secret{Enter}');
    expect((await screen.findAllByText(DONE, {}, {timeout: 4000}))[0]).toBeInTheDocument();
    expect(email()).toHaveValue('sam@example.com');
    expect(password()).toHaveValue('secret');
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('does not send a second time while submitting', async () => {
    const {user, onStateChange} = setup();
    await user.type(email(), 'sam@example.com');
    await user.type(password(), 'secret{Enter}');
    await user.click(button());
    await user.type(password(), '{Enter}');
    expect(onStateChange.mock.calls.filter(([s]) => s === 'submitting')).toHaveLength(1);
  });

  it('drops a pending answer once it is removed from the page', async () => {
    const {user, onStateChange, unmount} = setup();
    await user.type(email(), 'sam@example.com');
    await user.type(password(), 'wrong{Enter}');
    unmount();
    await wait(1800);
    expect(onStateChange).not.toHaveBeenCalledWith('refused');
  });
});
