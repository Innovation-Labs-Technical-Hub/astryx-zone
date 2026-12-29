import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import FileExplorer, {type FileEntry, type FileExplorerProps} from './file-explorer';

function setup(props: FileExplorerProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <FileExplorer onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const button = (name: string | RegExp) => screen.getByRole('button', {name});
const title = () => screen.getByRole('heading', {level: 1});
const row = (name: string) => button(new RegExp(`^${name.replace(/[.]/g, '\\.')}`));
const search = () => screen.getByRole('textbox', {name: 'Search this folder'});
const nameField = () => screen.queryByRole('textbox', {name: 'Name of the folder'});
const details = () => screen.queryByRole('region', {name: 'Details'});

async function newFolder(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(button('New folder'));
  if (name) await user.type(nameField()!, name);
  await user.click(button('Create folder'));
}

/** The names listed, read from the text of each row. */
const names = () =>
  screen.queryAllByRole('listitem').map(item =>
    item.textContent!.replace(/(Folder, |[\d.]+ (KB|MB), ).*$/, ''),
  );

async function sortBy(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('combobox', {name: 'Sort by'}));
  await user.click(screen.getByRole('option', {name: label}));
}

describe('File explorer, browsing', () => {
  it('lists folders above files, in each of the three orders', async () => {
    const {user} = setup();
    expect(title()).toHaveTextContent('Shared files');
    expect(names()).toEqual([
      'Catalogue',
      'Invoices',
      'New season',
      'Opening hours.pdf',
      'Price list.xlsx',
      'Stock count notes.txt',
    ]);
    await sortBy(user, 'Newest first');
    expect(names()).toEqual([
      'Catalogue',
      'Invoices',
      'New season',
      'Opening hours.pdf',
      'Price list.xlsx',
      'Stock count notes.txt',
    ]);
    await sortBy(user, 'Largest first');
    expect(names().slice(3)).toEqual(['Opening hours.pdf', 'Price list.xlsx', 'Stock count notes.txt']);
    await user.click(row('Invoices'));
    expect(names()).toEqual(['Invoice 1041.pdf', 'Invoice 1042.pdf']);
    await sortBy(user, 'Newest first');
    expect(names()).toEqual(['Invoice 1042.pdf', 'Invoice 1041.pdf']);
    await sortBy(user, 'Name');
    expect(names()).toEqual(['Invoice 1041.pdf', 'Invoice 1042.pdf']);
  });

  it('opens folders, focuses their name and goes back up by the path', async () => {
    const {user} = setup();
    await user.click(row('Catalogue'));
    expect(title()).toHaveTextContent('Catalogue');
    expect(title()).toHaveFocus();
    await user.click(row('Photos'));
    expect(title()).toHaveTextContent('Photos');
    await user.click(button('Catalogue'));
    expect(title()).toHaveTextContent('Catalogue');
    await user.click(button('Shared files'));
    expect(title()).toHaveTextContent('Shared files');
    expect(screen.queryByRole('button', {name: 'Shared files'})).toBeNull();
  });

  it('shows the size, day and folder of a chosen file, until it is closed', async () => {
    const {user} = setup();
    expect(details()).toBeNull();
    await user.click(row('Price list.xlsx'));
    expect(within(details()!).getByRole('heading', {name: 'Price list.xlsx'})).toBeVisible();
    expect(details()).toHaveTextContent('47 KB');
    expect(details()).toHaveTextContent('22 Dec 2026');
    expect(details()).toHaveTextContent('Shared files');
    await user.click(button('Close details'));
    expect(details()).toBeNull();
  });

  it('searches this folder only, whatever the case, and can clear it', async () => {
    const {user, onStateChange} = setup();
    await user.type(search(), 'PRICE');
    expect(names()).toEqual(['Price list.xlsx']);
    await user.clear(search());
    await user.type(search(), 'mug');
    expect(screen.getByRole('heading', {name: 'Nothing here has that name'})).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('no-match');
    await user.click(button('Clear search'));
    expect(names()).toHaveLength(6);
    expect(search()).toHaveValue('');
    expect(title()).toHaveFocus();
  });
});

describe('File explorer, new folder', () => {
  it('adds it among the folders and says so', async () => {
    const {user} = setup();
    await user.type(search(), 'price');
    await newFolder(user, '  Archive ');
    expect(nameField()).toBeNull();
    expect(search()).toHaveValue('');
    expect(names().slice(0, 4)).toEqual(['Archive', 'Catalogue', 'Invoices', 'New season']);
    await vi.waitFor(() => expect(announced()).toContain('Folder Archive added'));
    await user.click(row('Archive'));
    expect(screen.getByRole('heading', {name: 'This folder is empty'})).toBeVisible();
  });

  it('refuses an empty name and one already there, each time', async () => {
    const {user} = setup();
    await newFolder(user, '');
    expect(screen.getByText('Enter a name.', ON_PAGE)).toBeVisible();
    await user.type(nameField()!, 'invoices');
    expect(screen.queryByText('Enter a name.', ON_PAGE)).toBeNull();
    await user.click(button('Create folder'));
    expect(screen.getByText('Something here already has that name.', ON_PAGE)).toBeVisible();
    await user.click(button('Create folder'));
    expect(screen.getByText('Something here already has that name.', ON_PAGE)).toBeVisible();
    expect(names()).toHaveLength(6);
    await user.click(button('Cancel'));
    await user.click(button('New folder'));
    expect(nameField()).toHaveValue('');
    expect(screen.queryByText('Something here already has that name.', ON_PAGE)).toBeNull();
  });
});

describe('File explorer, states', () => {
  const STATES = ['normal', 'loading', 'empty', 'no-match', 'error'] as const;

  it('takes no focus and reports nothing when it opens, with one main landmark', () => {
    for (const initialState of STATES) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('opens each state as named', () => {
    const {unmount} = setup({initialState: 'empty'});
    expect(screen.getByRole('heading', {name: 'This folder is empty'})).toBeVisible();
    unmount();
    const second = setup({initialState: 'no-match'});
    expect(screen.getByRole('heading', {name: 'Nothing here has that name'})).toBeVisible();
    second.unmount();
    setup({initialState: 'loading'});
    expect(screen.getByRole('main').querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('button', {name: 'New folder'})).toBeNull();
    expect(screen.queryAllByRole('listitem')).toEqual([]);
  });

  it('error: "Try again" loads, and a second failure shows the error again', async () => {
    const {call, calls} = manual<[], FileEntry[]>();
    const {user, onStateChange} = setup({initialState: 'error', loadFiles: call});
    expect(notice('The files could not be loaded')).toBeDefined();
    expect(screen.queryByRole('button', {name: 'New folder'})).toBeNull();
    await user.click(button('Try again'));
    expect(title()).toHaveFocus();
    await act(async () => calls[0].reject(new Error('offline')));
    expect(notice('could not be loaded')).toBeDefined();
    await user.click(button('Try again'));
    await act(async () =>
      calls[1].resolve([
        {id: 'a', parent: null, name: 'Loaded.txt', kind: 'file', size: 10, changed: '2026-01-02'},
      ]),
    );
    expect(names()).toEqual(['Loaded.txt']);
    expect(screen.getByRole('listitem')).toHaveTextContent('1 KB');
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
    await vi.waitFor(() => expect(announced()).toContain('1 items loaded'));
  });

  it('drops the answer once it is removed from the page', async () => {
    const {call, calls} = manual<[], FileEntry[]>();
    const {user, onStateChange, unmount} = setup({initialState: 'error', loadFiles: call});
    await user.click(button('Try again'));
    onStateChange.mockClear();
    unmount();
    await act(async () => calls[0].resolve([]));
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('File explorer, order, search and focus', () => {
  it('lists the largest file first', async () => {
    const file = (id: string, size: number): FileEntry => ({
      id,
      parent: null,
      name: id,
      kind: 'file',
      size,
      changed: '2026-01-01',
    });
    const {user} = setup({
      initialState: 'error',
      loadFiles: async () => [file('a', 1000), file('b', 2000)],
    });
    await user.click(button('Try again'));
    await sortBy(user, 'Largest first');
    expect(names()).toEqual(['b', 'a']);
  });

  it('opens a folder with an empty search', async () => {
    const {user} = setup();
    await user.type(search(), 'cat');
    await user.click(row('Catalogue'));
    expect(search()).toHaveValue('');
  });

  it('keeps the focus when the form or the details close', async () => {
    const {user} = setup();
    await newFolder(user, 'Paid');
    expect(button('New folder')).toHaveFocus();
    await user.click(button('New folder'));
    await user.click(button('Cancel'));
    expect(button('New folder')).toHaveFocus();
    await user.click(row('Price list.xlsx'));
    await user.click(button('Close details'));
    expect(row('Price list.xlsx')).toHaveFocus();
  });
});
