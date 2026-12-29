import {act, fireEvent, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {StrictMode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ON_PAGE, announced, manual, notice} from '../../test/page';
import KanbanBoard, {type BoardTask, type KanbanBoardProps} from './kanban-board';

function setup(props: KanbanBoardProps = {}) {
  const onStateChange = vi.fn();
  const view = render(
    <StrictMode>
      <KanbanBoard onStateChange={onStateChange} {...props} />
    </StrictMode>,
  );
  return {user: userEvent.setup(), onStateChange, ...view};
}

const button = (name: string) => screen.getByRole('button', {name});
const column = (name: string) => screen.getByRole('region', {name});
const card = (id: string) => document.querySelector<HTMLElement>(`[data-task="${id}"]`)!;
const ids = (name: string) =>
  [...column(name).querySelectorAll('[data-task]')].map(node => node.getAttribute('data-task'));
const titleField = () => screen.queryByRole('textbox', {name: 'Title of the new task'});

/** A stand-in for what the browser carries while something is dragged. */
function carried(type?: string, id = '') {
  const data: Record<string, string> = type ? {[type]: id} : {};
  return {
    get types() {
      return Object.keys(data);
    },
    setData: (kind: string, value: string) => void (data[kind] = value),
    getData: (kind: string) => data[kind] ?? '',
  };
}

async function add(user: ReturnType<typeof userEvent.setup>, title: string) {
  await user.click(button('Add task'));
  await user.type(titleField()!, title);
  await user.click(button('Add to To do'));
}

describe('Kanban board, normal', () => {
  it('has four columns, in order, and counts the tasks', () => {
    render(<KanbanBoard />);
    expect(screen.getAllByRole('heading', {level: 2}).map(h => h.textContent)).toEqual([
      'To do',
      'In progress',
      'In review',
      'Done',
    ]);
    expect(ids('To do')).toEqual(['T-101', 'T-102']);
    expect(ids('Done')).toEqual(['T-106', 'T-107']);
  });

  it('moves a task from its menu, to the end of the column, with the focus on it', async () => {
    const {user} = setup();
    await user.click(button('Move T-101'));
    expect(screen.queryByRole('menuitem', {name: 'Move to To do'})).toBeNull();
    await user.click(screen.getByRole('menuitem', {name: 'Move to Done'}));
    expect(ids('To do')).toEqual(['T-102']);
    expect(ids('Done')).toEqual(['T-106', 'T-107', 'T-101']);
    expect(card('T-101')).toHaveFocus();
    await vi.waitFor(() => expect(announced()).toContain('T-101 moved to Done'));
  });

  it('moves a dragged task, and takes nothing else that is dragged over it', () => {
    setup();
    const dataTransfer = carried();
    fireEvent.dragStart(card('T-101'), {dataTransfer});
    const over = fireEvent.dragOver(column('In review'), {dataTransfer});
    expect(over, 'the column accepts the drop').toBe(false);
    fireEvent.drop(column('In review'), {dataTransfer});
    expect(ids('In review')).toEqual(['T-105', 'T-101']);

    const file = carried('Files', 'x');
    expect(fireEvent.dragOver(column('Done'), {dataTransfer: file})).toBe(true);
    fireEvent.drop(column('Done'), {dataTransfer: file});
    expect(ids('Done')).toEqual(['T-106', 'T-107']);
  });

  it('leaves a task dropped on its own column where it is', () => {
    setup();
    const dataTransfer = carried();
    fireEvent.dragStart(card('T-101'), {dataTransfer});
    fireEvent.drop(column('To do'), {dataTransfer});
    expect(ids('To do')).toEqual(['T-101', 'T-102']);
  });

  it('searches the number, title and note, and says how many match', async () => {
    const {user} = setup();
    const search = screen.getByRole('textbox', {name: 'Search tasks'});
    await user.type(search, 'supplier');
    expect(screen.getByText('1 of 7 tasks match “supplier”', ON_PAGE)).toHaveAttribute('role', 'status');
    expect(ids('In review')).toEqual(['T-105']);
    expect(within(column('Done')).getByText('No match here')).toBeVisible();
    await user.clear(search);
    await user.type(search, 'T-103');
    expect(ids('In progress')).toEqual(['T-103']);
  });
});

describe('Kanban board, new task', () => {
  it('adds it to To do, clears the search and focuses it', async () => {
    const {user} = setup();
    await user.type(screen.getByRole('textbox', {name: 'Search tasks'}), 'supplier');
    await add(user, '  Count the crates  ');
    expect(titleField()).toBeNull();
    expect(ids('To do')).toEqual(['T-101', 'T-102', 'T-108']);
    expect(card('T-108')).toHaveFocus();
    expect(within(card('T-108')).getByRole('heading', {name: 'Count the crates'})).toBeVisible();
    await vi.waitFor(() => expect(announced()).toContain('T-108 added to To do'));
    await add(user, 'Another');
    expect(ids('To do').at(-1)).toBe('T-109');
  });

  it('refuses an empty title, says why, and takes the words away on the next letter', async () => {
    const {user} = setup();
    await add(user, '   ');
    expect(screen.getByText('Enter a title.', ON_PAGE)).toBeVisible();
    expect(ids('To do')).toEqual(['T-101', 'T-102']);
    await user.click(button('Add to To do'));
    expect(screen.getByText('Enter a title.', ON_PAGE)).toBeVisible();
    await user.type(titleField()!, 'x');
    expect(screen.queryByText('Enter a title.', ON_PAGE)).toBeNull();
  });

  it('forgets what was typed on Cancel', async () => {
    const {user} = setup();
    await add(user, ' ');
    await user.click(button('Cancel'));
    await user.click(button('Add task'));
    expect(titleField()).toHaveValue('');
    expect(screen.queryByText('Enter a title.', ON_PAGE)).toBeNull();
  });

  it('never gives a number that a loaded task already has', async () => {
    const loaded: BoardTask[] = [
      {id: 'T-108', column: 'done', title: 'Loaded', note: '', priority: 'low', due: '1 Jan'},
    ];
    const {user} = setup({initialState: 'error', loadTasks: async () => loaded});
    await user.click(button('Try again'));
    await add(user, 'New one');
    expect(ids('To do')).toEqual(['T-109']);
    expect(ids('Done')).toEqual(['T-108']);
  });
});

describe('Kanban board, states', () => {
  it('takes no focus and reports nothing when it opens, with one main landmark', () => {
    for (const initialState of ['normal', 'loading', 'empty', 'error'] as const) {
      const {onStateChange, unmount} = setup({initialState});
      expect(document.body, initialState).toHaveFocus();
      expect(onStateChange, initialState).not.toHaveBeenCalled();
      expect(screen.getAllByRole('main'), initialState).toHaveLength(1);
      unmount();
    }
  });

  it('loading and error offer no search and no new task', () => {
    for (const initialState of ['loading', 'error'] as const) {
      const {unmount} = setup({initialState});
      expect(screen.queryByRole('button', {name: 'Add task'}), initialState).toBeNull();
      expect(screen.queryByRole('textbox'), initialState).toBeNull();
      unmount();
    }
  });

  it('empty: offers the first task, and adding it shows the board', async () => {
    const {user, onStateChange} = setup({initialState: 'empty'});
    expect(screen.getByRole('heading', {name: 'No tasks in this sprint'})).toBeVisible();
    await user.click(button('Add the first task'));
    await user.type(titleField()!, 'First');
    await user.click(button('Add to To do'));
    expect(ids('To do')).toEqual(['T-108']);
    expect(within(column('Done')).getByText('No tasks here')).toBeVisible();
    expect(onStateChange).toHaveBeenLastCalledWith('normal');
  });

  it('error: "Try again" loads, with the focus on the title', async () => {
    const {call, calls} = manual<[], BoardTask[]>();
    const {user, onStateChange} = setup({initialState: 'error', loadTasks: call});
    expect(notice('The board could not be loaded')).toBeDefined();
    await user.click(button('Try again'));
    expect(screen.getByRole('heading', {level: 1})).toHaveFocus();
    await act(async () => calls[0].reject(new Error('offline')));
    expect(notice('could not be loaded')).toBeDefined();
    await user.click(button('Try again'));
    await act(async () => calls[1].resolve([]));
    expect(onStateChange).toHaveBeenLastCalledWith('empty');
    await vi.waitFor(() => expect(announced()).toContain('0 tasks loaded'));
  });

  it('drops the answer once it is removed from the page', async () => {
    const {call, calls} = manual<[], BoardTask[]>();
    const {user, onStateChange, unmount} = setup({initialState: 'error', loadTasks: call});
    await user.click(button('Try again'));
    onStateChange.mockClear();
    unmount();
    await act(async () => calls[0].resolve([]));
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

describe('Kanban board, counts and focus', () => {
  it('counts the tasks of each column and of the board', () => {
    render(<KanbanBoard />);
    for (const name of ['To do', 'In progress', 'In review', 'Done']) {
      expect(within(column(name)).getByText(String(ids(name).length)), name).toBeVisible();
    }
    const total = document.querySelectorAll('[data-task]').length;
    expect(total).toBeGreaterThan(0);
    expect(screen.getByRole('heading', {level: 1}).parentElement).toHaveTextContent(String(total));
  });

  it('keeps the focus when the form of a new task is cancelled', async () => {
    const {user} = setup();
    await user.click(button('Add task'));
    await user.click(button('Cancel'));
    expect(button('Add task')).toHaveFocus();
  });
});
