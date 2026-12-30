import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import SignIn, {type SignInProps, type SignInState} from './sign-in';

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

  describe('when the signIn call fails', () => {
    const FAILED = 'Check your connection, then try again.';
    const failure = () => screen.queryByText('Could not sign in')?.closest('[role="alert"]') ?? null;

    const ways = [
      ['rejects', () => Promise.reject(new Error('offline'))],
      [
        'throws at once',
        (): Promise<boolean> => {
          throw new Error('offline');
        },
      ],
    ] as const;

    function setupWith(signIn: SignInProps['signIn']) {
      const onStateChange = vi.fn();
      const view = render(
        <StrictMode>
          <SignIn signIn={signIn} onStateChange={onStateChange} />
        </StrictMode>,
      );
      return {user: userEvent.setup(), onStateChange, ...view};
    }

    async function submit(user: ReturnType<typeof userEvent.setup>) {
      await user.type(email(), 'sam@example.com');
      await user.type(password(), 'secret{Enter}');
    }

    for (const [way, fail] of ways) {
      it(`says so, stops loading and keeps what was typed when the call ${way}`, async () => {
        const {user, onStateChange} = setupWith(fail);
        await submit(user);
        expect(failure()).toHaveTextContent(FAILED);
        expect(button()).not.toHaveAttribute('aria-busy', 'true');
        expect(email()).not.toHaveAttribute('readonly');
        expect(password()).not.toHaveAttribute('readonly');
        expect(email()).toHaveValue('sam@example.com');
        expect(password()).toHaveValue('secret');
        expect(password()).toHaveFocus();
        expect(screen.getAllByRole('main')).toHaveLength(1);
        expect(onStateChange).toHaveBeenLastCalledWith('normal');
      });

      it(`announces a second failure again when the call ${way}`, async () => {
        const {user} = setupWith(fail);
        await submit(user);
        const first = failure();
        await user.click(button());
        expect(failure()).not.toBeNull();
        // An alert is read when it appears, so it has to be a new one.
        expect(failure()).not.toBe(first);
        expect(button()).toHaveFocus();
      });
    }

    it('clears the message on a new attempt, and a retry that succeeds signs in', async () => {
      let accept = (_isAccepted: boolean) => {};
      const signIn = vi
        .fn<NonNullable<SignInProps['signIn']>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockImplementation(() => new Promise(resolve => (accept = resolve)));
      const {user, onStateChange} = setupWith(signIn);
      await submit(user);
      await user.click(button());
      expect(failure()).toBeNull();
      expect(button()).toHaveAttribute('aria-busy', 'true');

      await act(async () => accept(true));
      expect(screen.getAllByText(DONE)[0]).toBeInTheDocument();
      expect(failure()).toBeNull();
      expect(signIn).toHaveBeenLastCalledWith('sam@example.com', 'secret');
      expect(onStateChange).toHaveBeenLastCalledWith('normal');
    });

    it('clears the message when the next attempt has no password', async () => {
      const {user} = setupWith(() => Promise.reject(new Error('offline')));
      await submit(user);
      await user.clear(password());
      await user.click(button());
      expect(password()).toHaveAccessibleDescription('Enter your password.');
      expect(failure()).toBeNull();
    });

    it('reports nothing once it is removed from the page', async () => {
      let reject = (_error: Error) => {};
      const {user, onStateChange, unmount} = setupWith(
        () => new Promise((_resolve, no) => (reject = no)),
      );
      await submit(user);
      unmount();
      await act(async () => reject(new Error('offline')));
      expect(onStateChange).toHaveBeenLastCalledWith('submitting');
    });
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
