import {act, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import SettingsPage, {type Settings, type SettingsProps, type SettingsState} from './settings';

function setup(props: SettingsProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <SettingsPage onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

/** A save that each test answers when it chooses. */
function manualSave() {
  const calls: {resolve(): void; reject(error: Error): void}[] = [];
  const save = vi.fn(
    (_change: Partial<Settings>, _onScreen: Settings) =>
      new Promise<void>((resolve, reject) => calls.push({resolve: () => resolve(), reject})),
  );
  const succeed = (n: number) => act(async () => calls[n].resolve());
  const fail = (n: number) => act(async () => calls[n].reject(new Error('offline')));
  /** What the nth save was asked to change. */
  const change = (n: number) => save.mock.calls[n][0];
  return {save, succeed, fail, change};
}

const heading = () => screen.getByRole('heading', {level: 1, name: 'Settings'});
const tab = (name: string) => screen.getByRole('tab', {name});
const field = (name: string) => screen.getByRole('textbox', {name}) as HTMLInputElement;
const zone = () => screen.getByRole('combobox', {name: 'Time zone'});
const toggle = (name: string) => screen.getByRole('switch', {name}) as HTMLInputElement;
const button = (name: string) => screen.getByRole('button', {name: new RegExp(`^${name}`)});
const queryButton = (name: string) => screen.queryByRole('button', {name: new RegExp(`^${name}`)});
/** A visible notice. Announcements use `alert` regions of their own. */
const notice = (text: string) =>
  screen
    .queryAllByRole('alert')
    .find(node => !node.hasAttribute('data-astryx-live-region') && node.textContent?.includes(text));
const failure = () => notice('Changes not saved');
/** Text on the page itself, not what is only announced. */
const written = (text: string) =>
  screen.queryAllByText(text).filter(node => !node.closest('[data-astryx-live-region]'));
const toasts = () => written('Settings saved');
/** The words, on the tab shown, that mark a change which failed to save. */
const marks = () => written('Not saved').filter(node => !node.closest('[hidden]'));
const announced = () =>
  [...document.querySelectorAll('[data-astryx-live-region]')]
    .map(node => node.textContent)
    .join(' ');

/** Empties what was announced before, which stays on the page between tests. */
const forgetAnnouncements = () =>
  document.querySelectorAll('[data-astryx-live-region]').forEach(node => (node.textContent = ''));

async function retype(user: ReturnType<typeof userEvent.setup>, label: string, text: string) {
  await user.clear(field(label));
  if (text) await user.type(field(label), text);
}

const NAME_ERROR = 'Enter your name.';
const EMAIL_ERROR = 'Enter an email address, like name@company.com.';

describe('Settings, opening', () => {
  it('works with no props: two tabs, the profile first, with its values and "Save"', () => {
    render(<SettingsPage />);
    expect(heading()).toBeVisible();
    expect(screen.getAllByRole('tab').map(node => node.textContent)).toEqual([
      expect.stringContaining('Profile'),
      expect.stringContaining('Notifications'),
    ]);
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
    expect(field('Name')).toHaveValue('Mai Tran');
    expect(field('Email')).toHaveValue('mai.tran@example.com');
    expect(zone()).toHaveTextContent('Bangkok (UTC+7)');
    expect(button('Save')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(failure()).toBeUndefined();
  });

  it('takes no focus, reports nothing and calls nothing, in any state', () => {
    for (const initialState of ['normal', 'loading', 'error'] as SettingsState[]) {
      const loadSettings = vi.fn();
      const {save} = manualSave();
      const {onStateChange, unmount} = setup({initialState, loadSettings, saveSettings: save});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(loadSettings, initialState).not.toHaveBeenCalled();
      expect(save, initialState).not.toHaveBeenCalled();
      expect(toasts(), initialState).toEqual([]);
      unmount();
    }
  });

  for (const initialState of ['normal', 'loading', 'error'] as const) {
    it(`has one main landmark that holds the content in ${initialState}`, () => {
      setup({initialState});
      expect(screen.getAllByRole('main')).toHaveLength(1);
      expect(screen.getByRole('main').textContent).not.toBe('');
    });
  }
});

describe('Settings, Notifications tab', () => {
  it('says changes save at once, with three switches and no "Save"', async () => {
    const {user} = setup();
    await user.click(tab('Notifications'));
    expect(screen.getByText('Changes here are saved right away.')).toBeVisible();
    expect(screen.getAllByRole('switch')).toHaveLength(3);
    expect(toggle('New orders')).toBeChecked();
    expect(toggle('Weekly summary')).not.toBeChecked();
    expect(toggle('Low stock')).toBeChecked();
    expect(queryButton('Save')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('Settings, loading', () => {
  it('shows the tabs and names with placeholders, and nothing to edit or save', async () => {
    const {user} = setup({initialState: 'loading'});
    const panel = () => screen.getByRole('tabpanel');
    expect(panel()).toHaveAttribute('aria-busy', 'true');
    for (const name of ['Name', 'Email', 'Time zone']) expect(panel()).toHaveTextContent(name);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(queryButton('Save')).toBeNull();
    await user.click(tab('Notifications'));
    expect(panel()).toHaveAttribute('aria-busy', 'true');
    for (const name of ['New orders', 'Weekly summary', 'Low stock']) {
      expect(panel()).toHaveTextContent(name);
    }
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('Settings, load error', () => {
  it('says what failed and offers "Try again", with no tabs, fields or "Save"', () => {
    setup({initialState: 'error'});
    expect(heading()).toBeVisible();
    expect(notice('Settings could not be loaded')).toHaveTextContent(
      'Check your connection, then try again.',
    );
    expect(button('Try again')).toBeVisible();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(queryButton('Save')).toBeNull();
  });

  it('"Try again" loads the sample, moving focus to the title and announcing both steps', async () => {
    const {user, onStateChange} = setup({initialState: 'error'});
    await user.click(button('Try again'));
    expect(heading()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    await waitFor(() => expect(announced()).toContain('Loading settings'));
    await waitFor(() => expect(field('Name')).toHaveValue('Mai Tran'), {timeout: 4000});
    await waitFor(() => expect(onStateChange).toHaveBeenLastCalledWith('normal'));
    await waitFor(() => expect(announced()).toContain('Settings loaded'));
  });

  it('shows the error again after a second failure, then what the next try loads', async () => {
    const loaded: Settings = {
      name: 'Ravi Patel',
      email: 'ravi@patel.example',
      zone: 'Tokyo (UTC+9)',
      orders: false,
      summary: true,
      stock: false,
    };
    const loadSettings = vi
      .fn<() => Promise<Settings>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(loaded);
    const {user} = setup({initialState: 'error', loadSettings});
    const first = notice('Settings could not be loaded');
    await user.click(button('Try again'));
    const second = notice('Settings could not be loaded');
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
    await user.click(button('Try again'));
    expect(field('Name')).toHaveValue('Ravi Patel');
    expect(zone()).toHaveTextContent('Tokyo (UTC+9)');
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    await user.click(tab('Notifications'));
    expect(toggle('Weekly summary')).toBeChecked();
    expect(toggle('New orders')).not.toBeChecked();
  });
});

describe('Settings, saving the profile', () => {
  it('confirms, and the new values are still there after switching tabs', async () => {
    const {save, succeed, change} = manualSave();
    const {user} = setup({saveSettings: save});
    await retype(user, 'Name', 'Mai Lindqvist');
    await user.click(zone());
    await user.click(screen.getByRole('option', {name: 'Berlin (UTC+1)'}));
    expect(screen.getByText('Unsaved changes')).toBeVisible();
    await user.click(button('Save'));
    expect(change(0)).toEqual({name: 'Mai Lindqvist', zone: 'Berlin (UTC+1)'});
    expect(toasts()).toEqual([]);
    await succeed(0);
    await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    await user.click(tab('Notifications'));
    await user.click(tab('Profile'));
    expect(field('Name')).toHaveValue('Mai Lindqvist');
    expect(zone()).toHaveTextContent('Berlin (UTC+1)');
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('keeps an unsaved edit across tabs, and drops the mark when it is undone', async () => {
    const {user} = setup();
    await user.type(field('Name'), 'x');
    await user.click(tab('Notifications'));
    await user.click(tab('Profile'));
    expect(field('Name')).toHaveValue('Mai Tranx');
    expect(screen.getByText('Unsaved changes')).toBeVisible();
    await user.type(field('Name'), '{Backspace}');
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('sends on Enter once, and cannot be edited or sent again while it runs', async () => {
    const {save, succeed} = manualSave();
    const {user} = setup({saveSettings: save});
    await user.type(field('Name'), 'x{Enter}');
    expect(button('Save')).toHaveAttribute('aria-busy', 'true');
    await user.type(field('Name'), 'y{Enter}');
    await user.type(field('Email'), 'y');
    await user.click(button('Save'));
    await user.click(zone());
    expect(screen.queryByRole('option')).toBeNull();
    expect(save).toHaveBeenCalledTimes(1);
    expect(field('Name')).toHaveValue('Mai Tranx');
    expect(field('Email')).toHaveValue('mai.tran@example.com');
    await succeed(0);
    expect(button('Save')).not.toHaveAttribute('aria-busy');
    await user.type(field('Name'), 'y');
    expect(field('Name')).toHaveValue('Mai Tranxy');
  });

  it('saves without the spaces around a name or an email address', async () => {
    const {save, succeed, change} = manualSave();
    const {user} = setup({saveSettings: save});
    await retype(user, 'Name', '  Ines  ');
    await user.click(button('Save'));
    expect(change(0)).toEqual({name: 'Ines'});
    await succeed(0);
    expect(field('Name')).toHaveValue('Ines');
  });
});

describe('Settings, a refused profile', () => {
  it.each(['', '   '])('refuses the name %j at the field and sends nothing', async name => {
    const {save} = manualSave();
    const {user} = setup({saveSettings: save});
    await retype(user, 'Name', name);
    await user.click(button('Save'));
    expect(written(NAME_ERROR)).toHaveLength(1);
    expect(field('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Name')).toHaveFocus();
    expect(field('Name')).toHaveValue(name);
    expect(save).not.toHaveBeenCalled();
  });

  it.each(['', 'mai', 'mai@', '@example.com', 'mai@@example.com', 'mai tran@example.com'])(
    'refuses the email %j at the field and sends nothing',
    async email => {
      const {save} = manualSave();
      const {user} = setup({saveSettings: save});
      await retype(user, 'Email', email);
      await user.click(button('Save'));
      expect(written(EMAIL_ERROR)).toHaveLength(1);
      expect(field('Email')).toHaveAttribute('aria-invalid', 'true');
      expect(field('Email')).toHaveFocus();
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('focuses the first wrong field and clears a message when its field is typed in', async () => {
    const {user} = setup();
    await retype(user, 'Name', '');
    await retype(user, 'Email', 'mai');
    await user.click(button('Save'));
    expect(field('Name')).toHaveFocus();
    await user.type(field('Name'), 'M');
    expect(written(NAME_ERROR)).toEqual([]);
    expect(written(EMAIL_ERROR)).toHaveLength(1);
    await user.type(field('Email'), '@x');
    expect(written(EMAIL_ERROR)).toEqual([]);
  });
});

describe('Settings, a failed profile save', () => {
  async function failOnce() {
    const calls = manualSave();
    const view = setup({saveSettings: calls.save});
    await retype(view.user, 'Name', 'Ines');
    await view.user.click(button('Save'));
    await calls.fail(0);
    return {...view, ...calls};
  }

  it('keeps the change, marks it, and shows the message on both tabs', async () => {
    const {user} = await failOnce();
    expect(field('Name')).toHaveValue('Ines');
    expect(marks()).toHaveLength(1);
    expect(failure()).toHaveTextContent(
      'Your changes in Profile are still here. Check your connection, then try again.',
    );
    expect(toasts()).toEqual([]);
    await user.click(tab('Notifications'));
    expect(failure()).toBeVisible();
    expect(button('Try again')).toBeVisible();
    expect(marks()).toHaveLength(0);
    await user.click(tab('Profile'));
    expect(field('Name')).toHaveValue('Ines');
    expect(marks()).toHaveLength(1);
  });

  it('"Try again" that fails keeps the message and the focus, and says so', async () => {
    const {user, fail} = await failOnce();
    await user.click(button('Try again'));
    expect(button('Try again')).toHaveAttribute('aria-busy', 'true');
    await fail(1);
    expect(failure()).toBeVisible();
    expect(button('Try again')).toHaveFocus();
    await waitFor(() => expect(announced()).toContain('Changes still not saved'));
  });

  it('a "Save" that fails again says so, as the message does not change', async () => {
    const {user, fail} = await failOnce();
    forgetAnnouncements();
    await user.click(button('Save'));
    await fail(1);
    await waitFor(() => expect(announced()).toContain('Changes still not saved'));
  });

  it('"Try again" that works removes the message, confirms and focuses the title', async () => {
    const {user, succeed, change, save} = await failOnce();
    await user.click(tab('Notifications'));
    await user.click(button('Try again'));
    await user.click(button('Try again'));
    expect(save).toHaveBeenCalledTimes(2);
    expect(change(1)).toEqual({name: 'Ines'});
    await succeed(1);
    expect(failure()).toBeUndefined();
    await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
    await waitFor(() => expect(heading()).toHaveFocus());
    await user.click(tab('Profile'));
    expect(field('Name')).toHaveValue('Ines');
    expect(marks()).toHaveLength(0);
  });

  it('"Try again" sends the profile as it now is, edits made since the failure included', async () => {
    const {user, change, succeed} = await failOnce();
    await retype(user, 'Name', 'Ines M');
    await retype(user, 'Email', 'ines@moreau.example');
    await user.click(button('Try again'));
    expect(change(1)).toEqual({name: 'Ines M', email: 'ines@moreau.example'});
    await succeed(1);
    expect(screen.queryByText('Unsaved changes')).toBeNull();
    expect(failure()).toBeUndefined();
  });

  it('"Try again" refuses a profile that has since become wrong', async () => {
    const {user, save} = await failOnce();
    await retype(user, 'Email', 'ines');
    await user.click(tab('Notifications'));
    await user.click(button('Try again'));
    expect(tab('Profile')).toHaveAttribute('aria-selected', 'true');
    expect(field('Email')).toHaveFocus();
    expect(written(EMAIL_ERROR)).toHaveLength(1);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('forgets the failure once the saved value is typed back', async () => {
    const {user} = await failOnce();
    await retype(user, 'Name', 'Mai Tran');
    expect(failure()).toBeUndefined();
    expect(marks()).toHaveLength(0);
    await user.type(field('Name'), 'x');
    expect(failure()).toBeUndefined();
    expect(screen.getByText('Unsaved changes')).toBeVisible();
  });

  it('does not send a change twice while "Save" is already sending it', async () => {
    const {user, save, succeed} = await failOnce();
    await user.click(button('Save'));
    await user.click(button('Try again'));
    expect(save).toHaveBeenCalledTimes(2);
    await succeed(1);
    expect(failure()).toBeUndefined();
  });
});

describe('Settings, switches', () => {
  async function open() {
    const calls = manualSave();
    const view = setup({saveSettings: calls.save});
    await view.user.click(tab('Notifications'));
    return {...view, ...calls};
  }

  it('saves at once, and the value is still there after switching tabs', async () => {
    const {user, save, succeed, change} = await open();
    await user.click(toggle('Weekly summary'));
    expect(change(0)).toEqual({summary: true});
    expect(toggle('Weekly summary')).toBeChecked();
    expect(toggle('Weekly summary')).toHaveAttribute('aria-busy', 'true');
    await user.click(toggle('Weekly summary'));
    expect(toggle('Weekly summary')).toBeChecked();
    expect(save).toHaveBeenCalledTimes(1);
    await user.click(toggle('Low stock'));
    expect(change(1)).toEqual({stock: false});
    await succeed(0);
    await succeed(1);
    await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
    expect(toggle('Weekly summary')).not.toHaveAttribute('aria-busy');
    await user.click(tab('Profile'));
    await user.click(tab('Notifications'));
    expect(toggle('Weekly summary')).toBeChecked();
    expect(toggle('Low stock')).not.toBeChecked();
    expect(failure()).toBeUndefined();
  });

  it('keeps a failed change, marks it, and shows the message on both tabs', async () => {
    const {user, fail} = await open();
    await user.click(toggle('Weekly summary'));
    await fail(0);
    expect(toggle('Weekly summary')).toBeChecked();
    expect(toggle('Weekly summary')).toHaveAccessibleDescription(/Not saved/);
    expect(marks()).toHaveLength(1);
    expect(failure()).toHaveTextContent('Your changes in Notifications are still here.');
    await user.click(tab('Profile'));
    expect(failure()).toBeVisible();
    expect(button('Try again')).toBeVisible();
  });

  it('"Try again" sends the failed switch and ends the failure', async () => {
    const {user, fail, succeed, change} = await open();
    await user.click(toggle('Weekly summary'));
    await fail(0);
    await user.click(button('Try again'));
    expect(change(1)).toEqual({summary: true});
    expect(marks()).toHaveLength(0);
    await succeed(1);
    expect(failure()).toBeUndefined();
    expect(toggle('Weekly summary')).toBeChecked();
    await waitFor(() => expect(heading()).toHaveFocus());
  });

  it('a switch put back needs no save, and a later change does not show the old failure', async () => {
    const {user, fail, save} = await open();
    await user.click(toggle('Weekly summary'));
    await fail(0);
    await user.click(toggle('Weekly summary'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(failure()).toBeUndefined();
    expect(marks()).toHaveLength(0);
    await user.click(toggle('Weekly summary'));
    expect(save).toHaveBeenCalledTimes(2);
    expect(failure()).toBeUndefined();
  });

  it('names both tabs when both have a failed change, and retries them together', async () => {
    const {user, fail, change} = await open();
    await user.click(toggle('Weekly summary'));
    await fail(0);
    await user.click(tab('Profile'));
    await user.type(field('Name'), 'x{Enter}');
    await fail(1);
    expect(failure()).toHaveTextContent('Your changes in Profile and Notifications are still here.');
    await user.click(button('Try again'));
    expect(change(2)).toEqual({name: 'Mai Tranx', summary: true});
  });
});

describe('Settings, the demo calls', () => {
  it('fail every save while the Name field says fail, so that both can be tried', async () => {
    const {user} = setup();
    await retype(user, 'Name', 'fail');
    await user.click(button('Save'));
    await waitFor(() => expect(failure()).toBeDefined(), {timeout: 4000});
    expect(field('Name')).toHaveValue('fail');
    await user.click(tab('Notifications'));
    await user.click(toggle('Weekly summary'));
    await waitFor(() => expect(toggle('Weekly summary')).not.toHaveAttribute('aria-busy'), {
      timeout: 4000,
    });
    expect(marks()).toHaveLength(1);
    expect(failure()).toHaveTextContent('Profile and Notifications');

    await user.click(tab('Profile'));
    await retype(user, 'Name', 'Ines');
    await user.click(button('Try again'));
    await waitFor(() => expect(failure()).toBeUndefined(), {timeout: 4000});
    expect(field('Name')).toHaveValue('Ines');
  });

  it('fail a switch although the name "fail" was never sent', async () => {
    const {user} = setup();
    await retype(user, 'Name', 'fail');
    await user.click(tab('Notifications'));
    await user.click(toggle('Weekly summary'));
    await waitFor(() => expect(failure()).toBeDefined(), {timeout: 4000});
  });
});

describe('Settings, "Save" with nothing to send', () => {
  it('sends nothing and confirms', async () => {
    const {save} = manualSave();
    const {user} = setup({saveSettings: save});
    await user.click(button('Save'));
    expect(save).not.toHaveBeenCalled();
    await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
    expect(button('Save')).not.toHaveAttribute('aria-busy');
  });

  it('does not confirm while a switch that failed is still not saved, and says so', async () => {
    const {save, fail} = manualSave();
    const {user} = setup({saveSettings: save});
    await user.click(tab('Notifications'));
    await user.click(toggle('Weekly summary'));
    await fail(0);
    await user.click(tab('Profile'));
    forgetAnnouncements();
    await user.click(button('Save'));
    expect(save).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(announced()).toContain('Changes still not saved'));
    expect(toasts()).toEqual([]);
    expect(failure()).toBeVisible();
  });

  it('does not confirm while a switch is still being saved', async () => {
    const {save} = manualSave();
    const {user} = setup({saveSettings: save});
    await user.click(tab('Notifications'));
    await user.click(toggle('Weekly summary'));
    await user.click(tab('Profile'));
    await user.click(button('Save'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(toasts()).toEqual([]);
  });

  it('"Try again" sends nothing when only stray spaces differ from what is saved', async () => {
    const {save, fail} = manualSave();
    const {user} = setup({saveSettings: save});
    await retype(user, 'Name', 'Ines');
    await user.click(button('Save'));
    await fail(0);
    // A space first, so that typing never passes through the saved name.
    await retype(user, 'Name', ' Mai Tran');
    await user.click(button('Try again'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(failure()).toBeUndefined();
    await waitFor(() => expect(screen.getByRole('heading', {level: 1})).toHaveFocus());
    expect(field('Name')).toHaveValue('Mai Tran');
    await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
  });
});

describe('Settings, leaving', () => {
  it('shows no message for a save that ends after the page is gone', async () => {
    const {save, succeed} = manualSave();
    const {user, unmount} = setup({saveSettings: save});
    await user.type(field('Name'), 'x');
    await user.click(button('Save'));
    unmount();
    await succeed(0);
    expect(toasts()).toEqual([]);
  });
});
