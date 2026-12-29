import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {setNarrowScreen} from '../../test/setup';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import SetupWizard, {type SetupWizardProps, type Workspace} from './setup-wizard';

function setup(props: SetupWizardProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <SetupWizard onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

type User = ReturnType<typeof userEvent.setup>;

const button = (name: string) => screen.getByRole('button', {name});
const box = (name: string | RegExp) => screen.getByRole('textbox', {name});
const radio = (name: string) => screen.getByRole('radio', {name: new RegExp(`^${name}`)});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
const step = (name: string) => screen.getByRole('heading', {level: 2, name});

async function workspace(user: User, name = 'Harbour Supplies', url = 'harbour') {
  await user.type(box(/^Workspace name/), name);
  await user.type(box(/^Workspace URL/), url);
  await user.click(button('Next'));
}

async function toReview(user: User, invites = '') {
  await workspace(user);
  if (invites) await user.type(box(/^Email addresses/), invites);
  await user.click(button('Next'));
  await user.click(button('Next'));
}

const accept = (user: User) =>
  user.click(screen.getByRole('checkbox', {name: 'I accept the terms of service'}));

describe('Setup wizard, the steps', () => {
  it('goes from the workspace to the review, keeping what was entered', async () => {
    const {user} = setup();
    expect(step('Name your workspace')).toBeVisible();
    expect(button('Back')).toHaveAttribute('aria-disabled', 'true');
    await workspace(user);
    expect(step('Invite your team')).toHaveFocus();
    await user.type(box(/^Email addresses/), 'sam@example.com, ines@example.com');
    await user.click(radio('Guest'));
    await user.click(button('Next'));
    expect(radio('Team')).toBeChecked();
    await user.click(button('Next'));
    expect(step('Check and create')).toHaveFocus();
    expect(says('example.com/harbour')).not.toBeNull();
    expect(says('sam@example.com, ines@example.com as Guest')).not.toBeNull();
    expect(says('Europe')).toBeNull();
    expect(says('United States')).not.toBeNull();
    await user.click(button('Back'));
    await user.click(button('Back'));
    await user.click(button('Back'));
    expect(box(/^Workspace name/)).toHaveValue('Harbour Supplies');
  });

  it('refuses an empty workspace, then each wrong address, naming the field', async () => {
    const {user, onStateChange} = setup();
    await user.click(button('Next'));
    expect(says('Enter a name for the workspace.')).not.toBeNull();
    expect(says('Enter the address of the workspace.')).not.toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('missing');
    await vi.waitFor(() => expect(box(/^Workspace name/)).toHaveFocus());
    await user.type(box(/^Workspace name/), 'Harbour');
    await user.type(box(/^Workspace URL/), 'Not A Slug');
    await user.click(button('Next'));
    expect(says('Use small letters, numbers and single hyphens.')).not.toBeNull();
    await vi.waitFor(() =>
      expect(announced()).toContain('Use small letters, numbers and single hyphens.'),
    );
    expect(step('Name your workspace')).toBeVisible();
  });

  it('refuses a wrong email address, and a plan too small for the team', async () => {
    const {user} = setup();
    await workspace(user);
    await user.type(box(/^Email addresses/), 'sam@example.com nobody');
    await user.click(button('Next'));
    expect(says('Not an email address: nobody')).not.toBeNull();
    await user.clear(box(/^Email addresses/));
    await user.type(box(/^Email addresses/), 'a@x.example b@x.example c@x.example');
    await user.click(button('Next'));
    await user.click(radio('Free'));
    await user.click(button('Next'));
    expect(says('Free holds 3 people and you have 4. Choose a larger plan.')).not.toBeNull();
    await user.click(radio('Business'));
    await user.click(button('Next'));
    expect(step('Check and create')).toBeVisible();
  });

  it('counts an address typed twice once', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user} = setup({createWorkspace: call});
    await toReview(user, 'sam@example.com, sam@example.com');
    await accept(user);
    await user.click(button('Create workspace'));
    expect(calls[0].args[0].invites).toEqual(['sam@example.com']);
    await act(async () => calls[0].resolve());
    expect(says(/1 person to invite\./)).not.toBeNull();
  });

  it('says the step in words on a phone, with no row of steps', async () => {
    setNarrowScreen(true);
    const {user} = setup();
    expect(says('Step 1 of 4: Workspace')).not.toBeNull();
    await workspace(user);
    expect(says('Step 2 of 4: Team')).not.toBeNull();
  });
});

describe('Setup wizard, creating', () => {
  it('asks for the terms first', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user} = setup({createWorkspace: call});
    await toReview(user);
    await user.click(button('Create workspace'));
    expect(says('Accept the terms to create the workspace.')).not.toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('holds the form while creating, then says what was sent', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user, onStateChange} = setup({createWorkspace: call});
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    expect(onStateChange).toHaveBeenLastCalledWith('creating');
    expect(screen.getByRole('checkbox')).toBeDisabled();
    expect(button('Back')).toHaveAttribute('aria-disabled', 'true');
    await user.click(button('Create workspace'));
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0]).toMatchObject({name: 'Harbour Supplies', url: 'harbour', plan: 'team'});
    await act(async () => calls[0].resolve());
    expect(screen.getByRole('heading', {level: 1, name: 'Harbour Supplies is ready'})).toHaveFocus();
    expect(says(/Nobody has been invited yet\./)).not.toBeNull();
    await user.click(button('Set up another workspace'));
    expect(box(/^Workspace name/)).toHaveValue('');
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('shows why it was refused, and takes that away once something changes', async () => {
    const {user, onStateChange} = setup({
      createWorkspace: async () => Promise.reject(new Error('That name is banned.')),
    });
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    expect(notice('That name is banned.')).toBeDefined();
    expect(onStateChange).toHaveBeenLastCalledWith('error');
    await accept(user);
    expect(notice('That name is banned.')).toBeUndefined();
  });

  it('says something when the refusal has no words', async () => {
    const {user} = setup({createWorkspace: async () => Promise.reject('no')});
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    expect(notice('The workspace was not created. Try again.')).toBeDefined();
  });

  it('drops the answer once it is removed from the page', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user, onStateChange, unmount} = setup({createWorkspace: call});
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    onStateChange.mockClear();
    unmount();
    await act(async () => calls[0].reject(new Error('late')));
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Setup wizard, opened in a state', () => {
  it('takes no focus and reports nothing, with one main landmark', () => {
    for (const initialState of ['normal', 'missing', 'creating', 'error', 'done'] as const) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('shows what each one is named after', () => {
    const shows = (initialState: SetupWizardProps['initialState'], text: string) => {
      const {unmount} = setup({initialState});
      expect(says(text), text).not.toBeNull();
      unmount();
    };
    shows('missing', 'Enter a name for the workspace.');
    shows('error', 'That workspace URL is taken. Choose another one.');
    shows('done', 'Harbour Supplies is ready');
    setup({initialState: 'creating'});
    expect(button('Create workspace')).toHaveAttribute('aria-busy', 'true');
  });
});

describe('Setup wizard, what is chosen is what is shown and sent', () => {
  it('carries the region and the plan to the review and the call, with the name trimmed', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user} = setup({createWorkspace: call});
    await user.click(screen.getByRole('combobox', {name: 'Data region'}));
    await user.click(screen.getByRole('option', {name: 'Asia Pacific'}));
    await workspace(user, '  Harbour  ');
    await user.click(button('Next'));
    await user.click(radio('Business'));
    await user.click(button('Next'));
    expect(says('Asia Pacific')).not.toBeNull();
    expect(says(/^Business\. \$16 per person/)).not.toBeNull();
    await accept(user);
    await user.click(button('Create workspace'));
    expect(calls[0].args[0]).toEqual({
      name: 'Harbour',
      url: 'harbour',
      region: 'ap',
      invites: [],
      role: 'member',
      plan: 'business',
    });
  });

  it('refuses a name of spaces only', async () => {
    const {user} = setup();
    await workspace(user, '   ');
    expect(says('Enter a name for the workspace.')).not.toBeNull();
  });

  it('goes back to an earlier step from the row of steps', async () => {
    const {user} = setup();
    await toReview(user);
    await user.click(screen.getByRole('button', {name: /Team/}));
    expect(step('Invite your team')).toHaveFocus();
  });

  it('takes the refusal away once the address is changed', async () => {
    const {user} = setup({
      createWorkspace: async () => Promise.reject(new Error('That name is banned.')),
    });
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    await user.click(button('Back'));
    expect(notice('That name is banned.')).toBeUndefined();
  });

  it('takes the refusal away once a choice changes on the same step', async () => {
    const {user} = setup({initialState: 'error'});
    await user.click(screen.getByRole('checkbox'));
    expect(notice('That workspace URL is taken.')).toBeUndefined();
  });

  it('starts the next workspace from nothing', async () => {
    const {user} = setup({createWorkspace: async () => {}});
    await toReview(user, 'sam@example.com');
    await accept(user);
    await user.click(button('Create workspace'));
    await user.click(button('Set up another workspace'));
    await workspace(user);
    expect(box(/^Email addresses/)).toHaveValue('');
    await user.click(button('Next'));
    await user.click(button('Next'));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
});

describe('Setup wizard, the team', () => {
  it('holds the row of steps while creating, and drops an old refusal on the next try', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user} = setup({createWorkspace: call});
    await toReview(user);
    await accept(user);
    await user.click(button('Create workspace'));
    await user.click(screen.getByRole('button', {name: /Team/}));
    expect(step('Check and create')).toBeVisible();
    await act(async () => calls[0].reject(new Error('No.')));
    await user.click(button('Create workspace'));
    expect(notice('No.')).toBeUndefined();
  });

  it('separates addresses by new lines and semicolons, and counts each once in any case', async () => {
    const {call, calls} = manual<[Workspace], void>();
    const {user} = setup({createWorkspace: call});
    await toReview(user, 'A@x.example;b@x.example{Enter}a@X.example c@x.example');
    await accept(user);
    await user.click(button('Create workspace'));
    expect(calls[0].args[0].invites).toEqual(['A@x.example', 'b@x.example', 'c@x.example']);
    await act(async () => calls[0].resolve());
    expect(says(/3 people to invite\./)).not.toBeNull();
  });

  it('holds 200 people on Business, and past that asks for fewer', async () => {
    const {user} = setup();
    await workspace(user);
    const many = (count: number) =>
      Array.from({length: count}, (_, i) => `p${i}@x.example`).join(' ');
    await user.click(box(/^Email addresses/));
    await user.paste(many(200));
    await user.click(button('Next'));
    await user.click(radio('Business'));
    await user.click(button('Next'));
    expect(says('Business holds 200 people and you have 201. Invite fewer people.')).not.toBeNull();
    await user.click(button('Back'));
    await user.clear(box(/^Email addresses/));
    await user.click(box(/^Email addresses/));
    await user.paste(many(199));
    await user.click(button('Next'));
    await user.click(button('Next'));
    expect(step('Check and create')).toBeVisible();
  }, 30_000);
});
