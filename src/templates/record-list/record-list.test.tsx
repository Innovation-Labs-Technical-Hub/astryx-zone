import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {setNarrowScreen} from '../../test/setup';
import RecordList, {type Order, type RecordListProps, type RecordListState} from './record-list';

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

function setup(props: RecordListProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <RecordList onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

/** A load that each test answers when it chooses. */
function manualLoad() {
  const calls: {resolve(orders: Order[]): void; reject(error: Error): void}[] = [];
  const loadOrders = vi.fn(
    () => new Promise<Order[]>((resolve, reject) => calls.push({resolve, reject})),
  );
  return {loadOrders, calls};
}

const order = (id: string): Order => ({
  id,
  customer: 'Mai Tran',
  placed: '2026-12-01',
  status: 'paid',
  totalCents: 100,
});

const heading = () => screen.getByRole('heading', {level: 1, name: 'Orders'});
const search = () => screen.getByRole<HTMLInputElement>('combobox', {name: 'Search orders'});
/** The count the search field shows; screen readers also hear it from a live region. */
const count = (text: string) =>
  within(screen.getByRole('group', {name: 'Search orders'})).getByText(text);
/** The error notice. Announcements use `alert` regions of their own. */
const errorNotice = () =>
  screen.queryAllByRole('alert').find(node => node.textContent?.includes('could not be loaded'));
const isOff = (element: HTMLElement) => element.getAttribute('aria-disabled') === 'true';
const tryAgain = () => screen.getByRole('button', {name: 'Try again'});
const rowIds = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getByRole('link').textContent);
const ids = (from: number, to: number) =>
  Array.from({length: from - to + 1}, (_, index) => `HS-${from - index}`);
const announced = () =>
  [...document.querySelectorAll('[data-astryx-live-region]')]
    .map(node => node.textContent)
    .join(' ');

function expectNeverLooksEmpty() {
  expect(screen.queryByText(/no orders|no records|0 results/i)).toBeNull();
}

describe('Record list, normal', () => {
  it('works with no props and shows the newest 10 of 24 orders', () => {
    render(<RecordList />);
    expect(heading()).toBeVisible();
    expect(isOff(search())).toBe(false);
    expect(count('24 results')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual([
      'Order',
      'Customer',
      'Placed',
      'Status',
      'Total',
    ]);
    expect(rowIds()).toEqual(ids(1064, 1055));
    expect(screen.getByRole('navigation', {name: 'Orders pages'})).toBeInTheDocument();
    for (const name of ['Orders', 'Customers', 'Stock']) {
      expect(screen.getByRole('link', {name})).toBeInTheDocument();
    }
  });

  it('keeps a long name whole and shows a missing name and the extreme totals', () => {
    setup();
    expect(
      screen.getByText(
        'Featherstonehaugh-Cholmondeley Marine Engineering and Offshore Supply Partnership',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('No customer name')).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(screen.getByText('$1,284,500.00')).toBeInTheDocument();
    expect(screen.getByText('23 Dec 2026')).toBeInTheDocument();
  });

  it('takes no focus and reports nothing when it opens, in any state', () => {
    const states: RecordListState[] = ['normal', 'loading', 'empty', 'no-match', 'error'];
    for (const initialState of states) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      unmount();
    }
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('Record list, loading on open', () => {
  it('opens on the sample orders without calling the loader, as its header says', () => {
    const {loadOrders} = manualLoad();
    setup({loadOrders});
    expect(rowIds()).toEqual(ids(1064, 1055));
    expect(loadOrders).not.toHaveBeenCalled();
  });
});

describe('Record list, loading', () => {
  it('shows the column names and 10 placeholder rows, with search off and no count', () => {
    setup({initialState: 'loading'});
    expect(screen.getAllByRole('columnheader')).toHaveLength(5);
    expect(screen.getAllByRole('row')).toHaveLength(11);
    expect(screen.getByRole('table').closest('[aria-busy="true"]')).not.toBeNull();
    expect(isOff(search())).toBe(true);
    expect(screen.queryByText(/results?$/)).toBeNull();
    expect(within(screen.getByRole('table')).queryByRole('link')).toBeNull();
    expect(screen.queryByRole('navigation', {name: 'Orders pages'})).toBeNull();
    expectNeverLooksEmpty();
  });
});

describe('Record list, empty', () => {
  it('says there are no orders, with no search, table or pager', () => {
    setup({initialState: 'empty'});
    expect(screen.getByRole('heading', {level: 2, name: 'No orders yet'})).toBeVisible();
    expect(screen.getByText('Orders appear here when a customer places one.')).toBeVisible();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('navigation', {name: 'Orders pages'})).toBeNull();
  });
});

describe('Record list, failed load', () => {
  it('shows the error and nothing that looks like an empty list', () => {
    setup({initialState: 'error'});
    const alert = errorNotice()!;
    expect(alert).toHaveTextContent('Orders could not be loaded');
    expect(alert).toHaveTextContent('Check your connection, then try again.');
    expect(tryAgain()).toBeVisible();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/results?$/)).toBeNull();
    expectNeverLooksEmpty();
  });

  it('loads the rows on "Try again", moving focus to the title and announcing it', async () => {
    const {user, onStateChange} = setup({initialState: 'error'});
    await user.click(tryAgain());
    expect(heading()).toHaveFocus();
    expect(isOff(search())).toBe(true);
    expect(onStateChange).toHaveBeenLastCalledWith('loading');
    expectNeverLooksEmpty();
    await waitFor(() => expect(announced()).toContain('Loading orders'));

    await waitFor(() => expect(rowIds()).toEqual(ids(1064, 1055)), {timeout: 4000});
    expect(count('24 results')).toBeInTheDocument();
    await waitFor(() => expect(onStateChange).toHaveBeenLastCalledWith('normal'));
    await waitFor(() => expect(announced()).toContain('24 orders loaded'));
    expect(heading()).toHaveFocus();
  });

  it('shows the error again when the retry fails too, and can be tried once more', async () => {
    const {loadOrders, calls} = manualLoad();
    const {user, onStateChange} = setup({initialState: 'error', loadOrders});
    const firstAlert = errorNotice()!;
    await user.click(tryAgain());
    expect(errorNotice()).toBeUndefined();
    await act(async () => calls[0].reject(new Error('offline')));

    const secondAlert = errorNotice()!;
    expect(secondAlert).toHaveTextContent('Orders could not be loaded');
    // A new element, so a screen reader reads it again.
    expect(secondAlert).not.toBe(firstAlert);
    expect(heading()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('error');
    expect(screen.queryByRole('table')).toBeNull();
    expectNeverLooksEmpty();

    await user.click(tryAgain());
    await act(async () => calls[1].resolve([order('HS-2')]));
    expect(rowIds()).toEqual(['HS-2']);
    expect(loadOrders).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(announced()).toContain('1 order loaded'));
  });

  it('shows the empty state when the retry finds no orders', async () => {
    const {user, onStateChange} = setup({initialState: 'error', loadOrders: async () => []});
    await user.click(tryAgain());
    expect(screen.getByRole('heading', {name: 'No orders yet'})).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
  });

  it('drops the answer once it is removed from the page', async () => {
    const {loadOrders, calls} = manualLoad();
    const {user, unmount} = setup({initialState: 'error', loadOrders});
    await user.click(tryAgain());
    unmount();
    await act(async () => calls[0].resolve([order('HS-1'), order('HS-2'), order('HS-3')]));
    await new Promise(done => setTimeout(done, 300));
    expect(announced()).not.toContain('3 orders loaded');
  });
});

describe('Record list, search', () => {
  it('shows "no match" after Enter, keeping the condition and the focus', async () => {
    const {user, onStateChange} = setup();
    await user.type(search(), 'zebra');
    expect(rowIds()).toHaveLength(10);
    await user.keyboard('{Enter}');
    expect(screen.getByText('No orders match your search')).toBeVisible();
    expect(
      screen.getByText('Check the spelling, or clear the search to see all orders.'),
    ).toBeVisible();
    expect(screen.getByRole('button', {name: 'Text: contains zebra'})).toBeInTheDocument();
    expect(count('0 results')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('navigation', {name: 'Orders pages'})).toBeNull();
    expect(screen.queryByText('No orders yet')).toBeNull();
    expect(search()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('no-match');
  });

  it('restores every order and focuses the search on "Clear search"', async () => {
    const {user, onStateChange} = setup({initialState: 'no-match'});
    expect(count('0 results')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Clear search'}));
    expect(count('24 results')).toBeInTheDocument();
    expect(rowIds()).toEqual(ids(1064, 1055));
    expect(search()).toHaveFocus();
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('restores every order when the condition is removed with its own button', async () => {
    const {user} = setup({initialState: 'no-match'});
    await user.click(screen.getByRole('button', {name: 'Remove Text: contains zebra'}));
    expect(count('24 results')).toBeInTheDocument();
    expect(search()).toHaveFocus();
  });

  it('restores every order with the clear button inside the search field', async () => {
    const {user} = setup({initialState: 'no-match'});
    await user.click(screen.getByRole('button', {name: 'Clear all'}));
    expect(count('24 results')).toBeInTheDocument();
    expect(search()).toHaveFocus();
  });

  it('searches the order number and the customer name', async () => {
    const {user} = setup();
    await user.type(search(), 'hs-1063{Enter}');
    expect(rowIds()).toEqual(['HS-1063']);
    expect(count('1 result')).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    await user.type(search(), 'halvorsen{Enter}');
    expect(rowIds()).toEqual(['HS-1043']);
  });

  it('offers for text only the conditions that are right on number and name together', async () => {
    const {user} = setup();
    await user.type(search(), 'Text');
    const offered = (await screen.findAllByRole('option'))
      .map(option => option.textContent)
      .filter(label => label !== '"Text"');
    expect(offered).toEqual(['Text', 'Text contains', 'Text does not contain']);

    await user.clear(search());
    await user.type(search(), 'Text does not contain Mai Tran');
    await user.click(screen.getByRole('option', {name: 'Text does not contain "Mai Tran"'}));
    expect(count('23 results')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByText('Mai Tran')).toBeNull();
  });

  it('offers the status for a typed value and applies all conditions together', async () => {
    const {user} = setup();
    await user.type(search(), 'paid');
    await user.click(await screen.findByRole('option', {name: 'Status is Paid'}));
    expect(count('9 results')).toBeInTheDocument();
    for (const row of screen.getAllByRole('row').slice(1)) {
      expect(row).toHaveTextContent('Paid');
    }
    // 9 results fit one page.
    expect(screen.queryByRole('navigation', {name: 'Orders pages'})).toBeNull();
    await user.type(search(), 'mai{Enter}');
    expect(screen.getByText('No orders match your search')).toBeVisible();
    await user.click(screen.getByRole('button', {name: 'Clear search'}));
    expect(count('24 results')).toBeInTheDocument();
  });

  it('goes back to page 1 when the search changes', async () => {
    const {user} = setup();
    await user.click(screen.getByRole('button', {name: 'Go to page 3'}));
    await user.type(search(), 'hs-10{Enter}');
    expect(rowIds()).toEqual(ids(1064, 1055));
  });
});

describe('Record list, pages', () => {
  it('moves through the pages, keeping focus and bringing the list top into view', async () => {
    const {user, onStateChange} = setup();
    const previous = () => screen.getByRole('button', {name: /previous/i});
    const next = () => screen.getByRole('button', {name: /next/i});
    expect(isOff(previous())).toBe(true);

    await user.click(screen.getByRole('button', {name: 'Go to page 2'}));
    expect(rowIds()).toEqual(ids(1054, 1045));
    expect(screen.getByRole('button', {name: /page 2/i})).toHaveFocus();
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(heading());

    await user.click(next());
    expect(rowIds()).toEqual(ids(1044, 1041));
    expect(isOff(next())).toBe(true);
    expect(isOff(previous())).toBe(false);
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Record list on a phone', () => {
  it('shows one line per order instead of the table', () => {
    setNarrowScreen(true);
    setup();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('Total')).toBeNull();
    const lines = screen.getAllByRole('listitem').filter(line => /HS-\d+/.test(line.textContent!));
    expect(lines).toHaveLength(10);
    expect(within(lines[1]).getAllByRole('link')).toHaveLength(1);
    for (const text of ['Mai Tran', 'HS-1063, 22 Dec 2026', '$48.50', 'Shipped']) {
      expect(lines[1]).toHaveTextContent(text);
    }
    expect(lines[4]).toHaveTextContent('No customer name');
  });

  it('shows 10 placeholder lines while loading', () => {
    setNarrowScreen(true);
    setup({initialState: 'loading'});
    expect(screen.queryByRole('table')).toBeNull();
    const busy = document.querySelector<HTMLElement>('[aria-busy="true"]')!;
    expect(within(busy).getAllByRole('listitem')).toHaveLength(10);
  });
});
