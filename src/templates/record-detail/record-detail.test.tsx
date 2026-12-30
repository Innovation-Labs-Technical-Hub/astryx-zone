import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import RecordDetail, {
  type Order,
  type RecordDetailProps,
  type RecordDetailState,
} from './record-detail';

function setup(props: RecordDetailProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <RecordDetail onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

/** A call that each test answers when it chooses. */
function manual<T>() {
  const calls: {resolve(value: T): void; reject(error: Error): void}[] = [];
  const call = vi.fn(
    (_id: string) => new Promise<T>((resolve, reject) => calls.push({resolve, reject})),
  );
  return {call, calls};
}

const ORDER: Order = {
  status: 'paid',
  customer: 'Mai Tran',
  email: 'mai@tran.example',
  placed: '1 Dec 2026',
  items: '1 item',
  total: '$1.00',
  payment: 'Card',
  address: '1 Pier Road',
  method: 'Standard',
  expected: '8 Dec 2026',
  instructions: 'Leave at the door',
};

const title = () => screen.queryByRole('heading', {level: 1, name: 'Order HS-1062'});
const notFound = () => screen.queryByRole('heading', {name: 'Order not found'});
const button = (name: string) => screen.getByRole('button', {name});
const queryButton = (name: string) => screen.queryByRole('button', {name});
const dialog = () => screen.queryByRole('alertdialog');
const confirm = () => within(dialog()!).getByRole('button', {name: /^Delete order/});
const cancel = () => within(dialog()!).getByRole('button', {name: 'Cancel'});
/** A visible notice. Announcements use `alert` regions of their own. */
const notice = (text: string) =>
  screen.queryAllByRole('alert').find(node => node.textContent?.includes(text));
const announced = () =>
  [...document.querySelectorAll('[data-astryx-live-region]')]
    .map(node => node.textContent)
    .join(' ');
const value = (label: string) =>
  screen.getByText(label, {selector: 'dt, dt *'}).closest('dt')!.nextElementSibling!;
const deletedMessages = () => screen.queryAllByText('Order HS-1062 deleted');
const escape = () =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}),
    );
  });

/** Records whether "Order not found" is ever put on the page, however briefly. */
function watchForNotFound() {
  let seen = false;
  const observer = new MutationObserver(() => {
    // Headings only: announcements from earlier tests stay in their live regions.
    if (notFound()) seen = true;
  });
  observer.observe(document.body, {subtree: true, childList: true, characterData: true});
  return () => {
    observer.disconnect();
    return seen;
  };
}

describe('Record detail, normal', () => {
  it('works with no props and shows the order, its status and both groups', () => {
    render(<RecordDetail />);
    expect(title()).toBeVisible();
    expect(screen.getByRole('link', {name: 'All orders'})).toBeVisible();
    expect(screen.getByText('Waiting')).toBeVisible();
    expect(button('Delete')).toBeVisible();
    expect(screen.getByRole('heading', {level: 2, name: 'Order'})).toBeVisible();
    expect(screen.getByRole('heading', {level: 2, name: 'Delivery'})).toBeVisible();
    expect(value('Customer')).toHaveTextContent('Osei & Daughters');
    expect(value('Total')).toHaveTextContent('$312.00');
    expect(value('Instructions')).toHaveTextContent('Not given');
    expect(dialog()).toBeNull();
    expect(screen.queryByRole('alert')?.textContent ?? '').toBe('');
  });

  it('takes no focus and reports nothing when it opens, in any state', () => {
    const states: RecordDetailState[] = ['normal', 'loading', 'empty', 'error'];
    for (const initialState of states) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(deletedMessages(), initialState).toEqual([]);
      unmount();
    }
  });

  it('opens on the sample order without calling the loader, as its header says', () => {
    const {call} = manual<Order | null>();
    setup({loadOrder: call});
    expect(value('Customer')).toHaveTextContent('Osei & Daughters');
    expect(call).not.toHaveBeenCalled();
  });
});

describe('Record detail, other states', () => {
  it('loading: shows the field names with placeholders and nothing to delete', () => {
    setup({initialState: 'loading'});
    expect(title()).toBeVisible();
    expect(screen.getByText('Customer').closest('[aria-busy="true"]')).not.toBeNull();
    expect(value('Customer').textContent).toBe('');
    expect(queryButton('Delete')).toBeNull();
    expect(screen.queryByText('Waiting')).toBeNull();
    expect(notFound()).toBeNull();
  });

  it('empty: says the order is not found, with a way back and nothing else', () => {
    setup({initialState: 'empty'});
    expect(screen.getByRole('heading', {level: 1, name: 'Order not found'})).toBeVisible();
    expect(screen.getByText('It may have been deleted, or the link may be wrong.')).toBeVisible();
    expect(screen.getByRole('link', {name: 'See all orders'})).toBeVisible();
    expect(title()).toBeNull();
    expect(screen.queryByText('Customer')).toBeNull();
    expect(queryButton('Delete')).toBeNull();
  });

  it('error: keeps the order number and never looks like the empty state', () => {
    setup({initialState: 'error'});
    expect(title()).toBeVisible();
    expect(notice('Order could not be loaded')).toHaveTextContent(
      'Check your connection, then try again.',
    );
    expect(button('Try again')).toBeVisible();
    expect(screen.queryByText('Customer')).toBeNull();
    expect(queryButton('Delete')).toBeNull();
    expect(notFound()).toBeNull();
    expect(screen.queryByText(/not found|deleted/i)).toBeNull();
  });
});

describe('Record detail, main landmark', () => {
  for (const initialState of ['normal', 'loading', 'empty', 'error'] as const) {
    it(`is the one place for the content in ${initialState}`, () => {
      setup({initialState});
      expect(screen.getAllByRole('main')).toHaveLength(1);
      expect(screen.getByRole('main').textContent).not.toBe('');
    });
  }
});

describe('Record detail, "Try again"', () => {
  it('loads the sample order, moving focus to the title and announcing both steps', async () => {
    const stop = watchForNotFound();
    const {user, onStateChange} = setup({initialState: 'error'});
    await user.click(button('Try again'));
    expect(title()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    await waitFor(() => expect(announced()).toContain('Loading order'));
    await waitFor(() => expect(button('Delete')).toBeVisible(), {timeout: 4000});
    await waitFor(() => expect(onStateChange).toHaveBeenLastCalledWith('normal'));
    await waitFor(() => expect(announced()).toContain('Order loaded'));
    expect(stop()).toBe(false);
  });

  it('shows the error again after a second failure, then what the next try loads', async () => {
    const stop = watchForNotFound();
    const {call, calls} = manual<Order | null>();
    const {user} = setup({initialState: 'error', loadOrder: call});
    const first = notice('Order could not be loaded');
    await user.click(button('Try again'));
    await act(async () => calls[0].reject(new Error('offline')));
    const second = notice('Order could not be loaded');
    expect(second).toBeDefined();
    // A new element, so a screen reader reads it again.
    expect(second).not.toBe(first);
    expect(title()).toHaveFocus();
    await user.click(button('Try again'));
    await act(async () => calls[1].resolve(ORDER));
    expect(value('Customer')).toHaveTextContent('Mai Tran');
    expect(value('Instructions')).toHaveTextContent('Leave at the door');
    expect(screen.getByText('Paid')).toBeVisible();
    expect(call).toHaveBeenNthCalledWith(2, 'HS-1062');
    expect(stop()).toBe(false);
  });

  it('shows "not found", with the focus on it, when there is no such order', async () => {
    const {user, onStateChange} = setup({initialState: 'error', loadOrder: async () => null});
    await user.click(button('Try again'));
    expect(notFound()!.closest('[tabindex="-1"]')).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
    expect(deletedMessages()).toEqual([]);
  });
});

describe('Record detail, delete', () => {
  it('asks first, with the focus on Cancel, and has deleted nothing yet', async () => {
    const {call} = manual<void>();
    const {user} = setup({deleteOrder: call});
    await user.click(button('Delete'));
    expect(dialog()).toHaveAccessibleName('Delete order HS-1062?');
    expect(dialog()).toHaveAccessibleDescription(
      'The order and its delivery details will be removed. You cannot undo this.',
    );
    expect(cancel()).toHaveFocus();
    expect(call).not.toHaveBeenCalled();
  });

  for (const [how, close] of [
    ['Cancel', (user: ReturnType<typeof userEvent.setup>) => user.click(cancel())],
    ['Escape', escape],
  ] as const) {
    it(`changes nothing on ${how}`, async () => {
      const {call} = manual<void>();
      const {user, onStateChange} = setup({deleteOrder: call});
      await user.click(button('Delete'));
      await close(user);
      expect(dialog()).toBeNull();
      expect(value('Customer')).toHaveTextContent('Osei & Daughters');
      expect(button('Delete')).toHaveFocus();
      expect(call).not.toHaveBeenCalled();
      expect(onStateChange).not.toHaveBeenCalled();
      expect(deletedMessages()).toEqual([]);
    });
  }

  it('ignores Cancel, Escape and a second press while the deletion runs', async () => {
    const {call, calls} = manual<void>();
    const {user} = setup({deleteOrder: call});
    await user.click(button('Delete'));
    await user.click(confirm());
    expect(confirm()).toHaveAttribute('aria-busy', 'true');
    await user.click(cancel());
    expect(dialog()).not.toBeNull();
    await escape();
    await escape();
    expect(dialog()).not.toBeNull();
    await user.click(confirm());
    expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith('HS-1062');
    expect(deletedMessages()).toEqual([]);
    expect(value('Customer')).toHaveTextContent('Osei & Daughters');
    await act(async () => calls[0].resolve());
  });

  it('after it, says so, shows the empty state and moves the focus there', async () => {
    const {user, onStateChange} = setup();
    await user.click(button('Delete'));
    await user.click(confirm());
    await waitFor(() => expect(notFound()).toBeVisible(), {timeout: 4000});
    expect(dialog()).toBeNull();
    expect(queryButton('Delete')).toBeNull();
    await waitFor(() => expect(onStateChange).toHaveBeenLastCalledWith('empty'));
    await waitFor(() => expect(deletedMessages().length).toBeGreaterThan(0));
    expect(notFound()!.closest('[tabindex="-1"]')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', {name: 'See all orders'})).toHaveFocus();
  });

  it('when it fails, keeps the order and says nothing was changed', async () => {
    const {call, calls} = manual<void>();
    const {user, onStateChange} = setup({deleteOrder: call});
    await user.click(button('Delete'));
    await user.click(confirm());
    await act(async () => calls[0].reject(new Error('offline')));
    expect(dialog()).toBeNull();
    expect(notice('Order could not be deleted')).toHaveTextContent(
      'Nothing was changed. Choose Delete to try again.',
    );
    expect(value('Customer')).toHaveTextContent('Osei & Daughters');
    expect(button('Delete')).toHaveFocus();
    expect(onStateChange).not.toHaveBeenCalled();
    expect(deletedMessages()).toEqual([]);

    // Cancelling keeps the notice; confirming again takes it away.
    await user.click(button('Delete'));
    await user.click(cancel());
    expect(notice('Order could not be deleted')).toBeDefined();
    await user.click(button('Delete'));
    await user.click(confirm());
    expect(notice('Order could not be deleted')).toBeUndefined();
    await act(async () => calls[1].resolve());
    expect(notFound()).toBeVisible();
  });

  it('drops the answer once it is removed from the page', async () => {
    const {call, calls} = manual<void>();
    const {user, onStateChange, unmount} = setup({deleteOrder: call});
    await user.click(button('Delete'));
    await user.click(confirm());
    unmount();
    await act(async () => calls[0].resolve());
    expect(onStateChange).not.toHaveBeenCalled();
    expect(deletedMessages()).toEqual([]);
  });
});
