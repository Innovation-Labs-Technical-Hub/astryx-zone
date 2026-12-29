import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import AiChat, {type AiChatProps, type Turn} from './ai-chat';

function setup(props: AiChatProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <AiChat onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const button = (name: string | RegExp) => screen.getByRole('button', {name});
const composer = () => screen.getByRole('textbox', {name: 'Message input'});
const says = (text: string | RegExp) => screen.queryByText(text, ON_PAGE);
const turns = () => screen.queryAllByRole('article').length;
const SUGGESTION = 'How do I clean an enamel mug?';

async function write(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(composer(), text);
  await user.keyboard('{Enter}');
}

describe('AI chat', () => {
  it('asks with the conversation so far and shows the answer as Markdown', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user, onStateChange} = setup({reply: reply.call});
    await write(user, '  And rope? ');
    const [conversation] = reply.calls[0].args;
    expect(conversation).toHaveLength(5);
    expect(conversation.at(-1)).toEqual({from: 'you', text: 'And rope?'});
    expect(says('Writing a reply…')).not.toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('replying');
    await act(async () => reply.calls[0].resolve('Coil it **loosely**.'));
    expect(screen.getByText('loosely').tagName).toBe('STRONG');
    expect(says('Writing a reply…')).toBeNull();
    expect(turns()).toBe(6);
    await vi.waitFor(() => expect(announced()).toContain('Deck helper replied'));
    // The reply itself is read by the log, and is not said a second time.
    expect(announced()).not.toContain('loosely');
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('asks nothing while it is writing, or for spaces only', async () => {
    const reply = vi.fn(() => new Promise<string>(() => {}));
    const {user} = setup({reply});
    await write(user, '   ');
    expect(reply).not.toHaveBeenCalled();
    await write(user, 'One');
    await write(user, 'Two');
    expect(reply).toHaveBeenCalledTimes(1);
    // What was typed meanwhile is still there to send later.
    await vi.waitFor(() => expect(composer()).toHaveTextContent('Two'));
  });

  it('stops on request, and drops an answer that comes late', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user} = setup({reply: reply.call});
    await write(user, 'Wait');
    await user.click(button(/stop/i));
    expect(reply.calls[0].args[1].aborted).toBe(true);
    await act(async () => reply.calls[0].resolve('Too late.'));
    expect(says('Too late.')).toBeNull();
    expect(says('Writing a reply…')).toBeNull();
    await vi.waitFor(() => expect(announced()).toContain('Stopped'));
  });

  it('keeps the message when no reply comes, and tries again with the focus kept', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user, onStateChange} = setup({reply: reply.call});
    await write(user, 'Tides?');
    await act(async () => reply.calls[0].reject(new Error('offline')));
    expect(notice('No reply came')).toBeTruthy();
    expect(says('Tides?')).not.toBeNull();
    expect(onStateChange).toHaveBeenLastCalledWith('error');
    await user.click(button('Try again'));
    expect(composer()).toHaveFocus();
    expect(notice('No reply came')).toBeFalsy();
    expect(reply.calls[1].args[0]).toEqual(reply.calls[0].args[0]);
  });

  it('starts again from nothing, ending the request that runs', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user, onStateChange} = setup({reply: reply.call});
    await write(user, 'Wait');
    await user.click(button('New chat'));
    expect(reply.calls[0].args[1].aborted).toBe(true);
    expect(turns()).toBe(0);
    expect(says('What can I help with?')).not.toBeNull();
    expect(button('New chat')).toHaveAttribute('aria-disabled', 'true');
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
  });

  it('sends a suggestion, with the focus moved to the field', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user} = setup({initialState: 'empty', reply: reply.call});
    await user.click(button(SUGGESTION));
    expect(reply.calls[0].args[0]).toEqual([{from: 'you', text: SUGGESTION}]);
    expect(composer()).toHaveFocus();
  });

  it('empties the field once a message is asked, and on a new chat', async () => {
    const {user} = setup({reply: () => new Promise<string>(() => {})});
    await write(user, 'Sent away');
    expect(composer()).not.toHaveTextContent('Sent away');
    await user.type(composer(), 'half a thought');
    await user.click(button('New chat'));
    expect(composer()).not.toHaveTextContent('half a thought');
  });

  it('says on the empty screen that the replies are made up', () => {
    setup({initialState: 'empty'});
    expect(says('Replies here are made up: no AI service is connected.')).not.toBeNull();
  });

  it('answers with the made-up sample reply, which fails on the word', async () => {
    const {user} = setup({initialState: 'empty'});
    const soon = {timeout: 4000};
    await write(user, 'Hello');
    await vi.waitFor(() => expect(says(/This is a made-up reply/)).not.toBeNull(), soon);
    await write(user, 'Please fail');
    await vi.waitFor(() => expect(notice('No reply came')).toBeTruthy(), soon);
  });

  it('shows no error when a stopped request rejects', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user} = setup({reply: reply.call});
    await write(user, 'Wait');
    await user.click(button(/stop/i));
    await act(async () => reply.calls[0].reject(new Error('Stopped')));
    expect(notice('No reply came')).toBeFalsy();
  });

  it('shows a reply being written when it opens as replying', () => {
    setup({initialState: 'replying'});
    expect(says('Writing a reply…')).not.toBeNull();
  });

  it('keeps the line breaks of a message', async () => {
    const {user} = setup({reply: () => new Promise<string>(() => {})});
    await user.type(composer(), 'one');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    await user.type(composer(), 'two{Enter}');
    const bubble = screen.getByText(/two/).closest<HTMLElement>('[style]');
    expect(bubble?.style.whiteSpace).toBe('pre-wrap');
  });

  it('says that a picture was there when it has no description', async () => {
    const {user} = setup({reply: async () => 'See ![](https://example.com/x.png)'});
    await write(user, 'Show me');
    await vi.waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('See [picture]'));
  });

  it('shows the description of a picture that a reply names, and no picture', async () => {
    const reply = async () => '![chart](https://example.com/x.png) and [![map][far]](https://example.com)\n\n[far]: https://example.com/y.png';
    const {user} = setup({reply});
    await write(user, 'Show me');
    await vi.waitFor(() => expect(screen.getByRole('log')).toHaveTextContent('[chart]'));
    expect(screen.getByRole('log').querySelector('img[src*="example.com"]')).toBeNull();
  });

  it('ends the request when it leaves the page', async () => {
    const reply = manual<[Turn[], AbortSignal], string>();
    const {user, unmount} = setup({reply: reply.call});
    await write(user, 'Wait');
    unmount();
    expect(reply.calls[0].args[1].aborted).toBe(true);
  });

  it('takes no focus and reports nothing when it opens, with one main landmark', () => {
    for (const initialState of ['normal', 'empty', 'replying', 'error'] as const) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });
});
