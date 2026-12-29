import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {setNarrowScreen} from '../../test/setup';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import Messages, {type MessagesProps, type Thread} from './messages';

function setup(props: MessagesProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <Messages onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const button = (name: string | RegExp) => screen.getByRole('button', {name});
const thread = (name: string) => button(new RegExp(`^(\\S\\S )?${name}`));
const composer = () => screen.getByRole('textbox', {name: 'Message input'});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
const title = (name: string) => screen.getByRole('heading', {level: 2, name});
// What an earlier test had announced stays on the page.
const hush = () =>
  document.querySelectorAll('[data-astryx-live-region]').forEach(node => (node.textContent = ''));
// What a screen reader calls each message.
const senders = () =>
  screen
    .getAllByRole('article')
    .map(a => document.getElementById(a.getAttribute('aria-labelledby') ?? '')?.textContent);
const bubble = (text: string) =>
  within(screen.getByRole('log')).getByText(text, {exact: false}).closest<HTMLElement>('[style]');

async function write(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(composer(), text);
  await user.keyboard('{Enter}');
}

describe('Messages, who wrote what', () => {
  it('names each sender of a group, and fills only my messages', () => {
    setup();
    expect(senders()).toEqual([
      'Ines Moreau',
      'You',
      'Sam Okafor',
      'You',
    ]);
    const log = within(screen.getByRole('log'));
    expect(log.getByText('Ines Moreau')).toBeVisible();
    expect(log.getByText('Sam Okafor')).toBeVisible();
    expect(bubble('Eight works.')?.style.background).toBe('var(--color-accent)');
    expect(bubble('Eight works.')?.style.color).toBe('var(--color-on-accent)');
    expect(log.getByText(/Can somebody pack lunch/).closest('[style*="--color-accent"]')).toBeNull();
  });

  it('calls each message by its sender in a conversation with one person too', async () => {
    const {user} = setup();
    await user.click(thread('Ines Moreau'));
    expect(senders()).toEqual(['Ines Moreau', 'Ines Moreau']);
  });
});

describe('Messages, conversations', () => {
  it('opens one, and takes its unread mark away', async () => {
    const {user} = setup();
    expect(says('2 new')).not.toBeNull();
    await user.click(thread('Ines Moreau'));
    expect(title('Ines Moreau')).toBeVisible();
    expect(says('2 new')).toBeNull();
    expect(says('The new lamps arrived at the shop.')).not.toBeNull();
  });

  it('finds a conversation by name, whatever the case and outer spaces', async () => {
    const {user} = setup();
    const search = screen.getByRole('textbox', {name: 'Search conversations'});
    const list = () => within(screen.getByRole('navigation')).queryAllByRole('listitem');
    await user.type(search, ' SAM ');
    expect(list()).toHaveLength(1);
    expect(list()[0]).toHaveTextContent('Sam Okafor');
    await user.type(search, 'zz');
    expect(list()).toHaveLength(0);
    expect(says('No conversation has that name.')).not.toBeNull();
  });

  it('keeps one draft for each conversation', async () => {
    const send = vi.fn(async () => {});
    const {user} = setup({send});
    await user.type(composer(), 'half a thought');
    await user.click(thread('Sam Okafor'));
    expect(composer()).not.toHaveTextContent('half a thought');
    await user.type(composer(), 'for Sam');
    await user.click(thread('Saturday crew'));
    expect(composer()).toHaveTextContent('half a thought');
    await user.keyboard('{Tab}');
    await user.click(thread('Sam Okafor'));
    expect(composer()).toHaveTextContent('for Sam');
    await user.type(composer(), '{Enter}');
    expect(send).toHaveBeenCalledWith('sam', 'for Sam');
    expect(composer()).not.toHaveTextContent('for Sam');
  });

  it('marks as read the conversation that opens by itself after a load', async () => {
    const load = async (): Promise<Thread[]> => [{id: 'a', name: 'Ada', unread: 3, messages: []}];
    const {user} = setup({initialState: 'error', loadThreads: load});
    await user.click(button('Try again'));
    expect(title('Ada')).toBeVisible();
    await vi.waitFor(() => expect(says('3 new')).toBeNull());
  });

  it('marks it as read once a wider window shows it', async () => {
    setNarrowScreen(true);
    const load = async (): Promise<Thread[]> => [{id: 'a', name: 'Ada', unread: 3, messages: []}];
    const {user} = setup({initialState: 'error', loadThreads: load});
    await user.click(button('Try again'));
    expect(says('3 new')).not.toBeNull();
    setNarrowScreen(false);
    // Anything that draws the page again, now wide.
    await user.type(screen.getByRole('textbox', {name: /search/i}), 'a');
    await vi.waitFor(() => expect(says('3 new')).toBeNull());
  });

  it('leaves it unread on a narrow screen, where it has not opened', async () => {
    setNarrowScreen(true);
    const load = async (): Promise<Thread[]> => [{id: 'a', name: 'Ada', unread: 3, messages: []}];
    const {user} = setup({initialState: 'error', loadThreads: load});
    await user.click(button('Try again'));
    // Let whatever would mark it as read run first.
    await act(() => new Promise<void>(done => setTimeout(done, 20)));
    expect(says('3 new')).not.toBeNull();
    await user.click(thread('Ada'));
    await user.click(button('Back'));
    expect(says('3 new')).toBeNull();
  });

  it('keeps what was typed when the same conversation is opened again', async () => {
    setNarrowScreen(true);
    const {user} = setup();
    await user.click(thread('Saturday crew'));
    await user.type(composer(), 'half a thought');
    await user.click(button('Back'));
    await user.click(thread('Saturday crew'));
    expect(composer()).toHaveTextContent('half a thought');
  });

  it('shows the list or the conversation on a narrow screen, keeping the focus', async () => {
    setNarrowScreen(true);
    const {user} = setup();
    expect(screen.queryByRole('log')).toBeNull();
    await user.click(thread('Sam Okafor'));
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(title('Sam Okafor')).toHaveFocus();
    await user.click(button('Back'));
    expect(screen.queryByRole('log')).toBeNull();
    expect(screen.getByRole('heading', {level: 1})).toHaveFocus();
  });
});

describe('Messages, sending', () => {
  it('shows a message on its way, then as sent, with the trimmed text', async () => {
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await write(user, '  On my way ');
    expect(send.calls[0].args).toEqual(['crew', 'On my way']);
    expect(says('Sending…')).not.toBeNull();
    expect(senders().at(-1)).toBe('You');
    await act(async () => send.calls[0].resolve());
    expect(says('Sending…')).toBeNull();
    expect(bubble('On my way')?.style.background).toBe('var(--color-accent)');
    expect(within(screen.getByRole('navigation')).getByText('On my way')).toBeVisible();
    await vi.waitFor(() =>
      expect(announced()).toContain('Message sent. This is a demo: nobody receives what you send.'),
    );
  });

  it('says on the page that nobody receives what is sent', () => {
    setup();
    expect(says('This is a demo: nobody receives what you send.')).not.toBeNull();
  });

  it('sends nothing that is only spaces', async () => {
    const send = vi.fn(async () => {});
    const {user} = setup({send});
    await write(user, '   ');
    expect(send).not.toHaveBeenCalled();
  });

  it('marks what was not sent, and sends it again with the focus kept', async () => {
    const send = manual<[string, string], void>();
    const {user, onStateChange} = setup({send: send.call});
    await write(user, 'Late');
    await act(async () => send.calls[0].reject(new Error('offline')));
    expect(notice('Not sent')).toBeTruthy();
    expect(onStateChange).toHaveBeenLastCalledWith('unsent');
    await user.click(button('Send again'));
    expect(composer()).toHaveFocus();
    expect(send.calls[1].args).toEqual(['crew', 'Late']);
    await act(async () => send.calls[1].resolve());
    expect(says('Not sent')).toBeNull();
    expect(screen.getAllByRole('article')).toHaveLength(5);
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('marks the conversation in the list when the reader has moved on', async () => {
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await write(user, 'Late');
    await user.click(thread('Sam Okafor'));
    await act(async () => send.calls[0].reject(new Error('offline')));
    const rows = within(screen.getByRole('navigation')).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Not sent');
    expect(rows[2]).not.toHaveTextContent('Not sent');
  });

  it('announces a failure once when the reader has moved on', async () => {
    hush();
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await write(user, 'Late');
    await user.click(thread('Sam Okafor'));
    await act(async () => send.calls[0].reject(new Error('offline')));
    await vi.waitFor(() => expect(announced()).toContain('Not sent: your message to Saturday crew.'));
    await user.click(thread('Saturday crew'));
    expect(screen.getByRole('log')).toHaveTextContent('Not sent');
    // Already said, so the line does not say it again.
    expect(notice('Not sent')).toBeFalsy();
  });

  it('announces a failure from the list on a narrow screen', async () => {
    hush();
    setNarrowScreen(true);
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await user.click(thread('Saturday crew'));
    await write(user, 'Late');
    await user.click(button('Back'));
    await act(async () => send.calls[0].reject(new Error('offline')));
    await vi.waitFor(() => expect(announced()).toContain('Not sent: your message to Saturday crew.'));
  });

  it('leaves it to the line under the message while the conversation is on screen', async () => {
    hush();
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await write(user, 'Late');
    await act(async () => send.calls[0].reject(new Error('offline')));
    expect(notice('Not sent')).toBeTruthy();
    await act(() => new Promise<void>(done => setTimeout(done, 200)));
    expect(announced()).not.toContain('your message to');
  });

  it('keeps the line breaks of a message, on its way and once sent', async () => {
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await user.type(composer(), 'one');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    await user.type(composer(), 'two{Enter}');
    expect(bubble('two')?.style.whiteSpace).toBe('pre-wrap');
    await act(async () => send.calls[0].resolve());
    expect(bubble('two')?.style.whiteSpace).toBe('pre-wrap');
    // Also in a message of somebody else.
    expect(bubble('Can somebody pack lunch')?.style.whiteSpace).toBe('pre-wrap');
  });

  it('opens the conversation with the message that was not sent, on a narrow screen', () => {
    setNarrowScreen(true);
    setup({initialState: 'unsent'});
    expect(screen.getByRole('log')).toHaveTextContent('I am running ten minutes late.');
    expect(notice('Not sent')).toBeTruthy();
  });

  it('marks the open conversation in the list, and waits with a busy list', () => {
    const current = (name: string) =>
      thread(name).closest('li')?.querySelector('[aria-current], [aria-selected="true"]') ?? null;
    const {unmount} = setup();
    expect(current('Saturday crew')).not.toBeNull();
    expect(current('Sam Okafor')).toBeNull();
    unmount();
    const {container} = setup({initialState: 'loading'});
    expect(container.querySelector('[aria-busy="true"]')?.children).toHaveLength(4);
  });

  it('keeps a message with the conversation it was written in', async () => {
    const send = manual<[string, string], void>();
    const {user} = setup({send: send.call});
    await write(user, 'For the crew');
    await user.click(thread('Sam Okafor'));
    expect(within(screen.getByRole('log')).queryByText('For the crew')).toBeNull();
    await act(async () => send.calls[0].resolve());
    expect(within(screen.getByRole('log')).queryByText('For the crew')).toBeNull();
    await user.click(thread('Saturday crew'));
    expect(within(screen.getByRole('log')).getByText('For the crew')).toBeVisible();
  });
});

describe('Messages, states', () => {
  it('takes no focus and reports nothing when it opens, with one main landmark', () => {
    for (const initialState of ['normal', 'loading', 'empty', 'error', 'unsent'] as const) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('shows a load that fails again, then the conversations of one that works', async () => {
    const load = manual<[], Thread[]>();
    const {user, onStateChange} = setup({initialState: 'error', loadThreads: load.call});
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1})).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    await act(async () => load.calls[0].reject(new Error('offline')));
    expect(notice('Messages could not be loaded')).toBeTruthy();
    await user.click(button('Try again'));
    await act(async () =>
      load.calls[1].resolve([{id: 'a', name: 'Ada', unread: 0, messages: []}]),
    );
    expect(title('Ada')).toBeVisible();
    expect(says('No messages yet')).not.toBeNull();
    await vi.waitFor(() => expect(announced()).toContain('1 conversation loaded'));
  });

  it('counts none and several in words that fit, and shows the empty page for none', async () => {
    const load = manual<[], Thread[]>();
    const {user} = setup({initialState: 'error', loadThreads: load.call});
    await user.click(button('Try again'));
    await act(async () => load.calls[0].resolve([]));
    expect(says('No conversations yet')).not.toBeNull();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    await vi.waitFor(() => expect(announced()).toContain('0 conversations loaded'));
  });

  it('says there is no conversation yet', () => {
    setup({initialState: 'empty'});
    expect(says('No conversations yet')).not.toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
