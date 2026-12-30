/*
 * Kanban board, based on the "kanban-board" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To use your own tasks, change these: loadSampleTasks (or pass the loadTasks
 * prop), COLUMNS, the title "Sprint board", the number given to new tasks
 * (NEXT_REF), and the line under LOAD ON OPEN, which you uncomment to load when
 * the page opens. Moves and new tasks stay on the page only: save them in move
 * and addTask. The tasks are invented.
 *
 * MIT License
 *
 * Copyright (c) 2026 Meta Platforms, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

'use client';

import {useEffect, useRef, useState, type DragEvent, type CSSProperties} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type KanbanBoardState = 'normal' | 'loading' | 'empty' | 'error';

export type ColumnId = 'todo' | 'doing' | 'review' | 'done';

export interface BoardTask {
  id: string;
  column: ColumnId;
  title: string;
  note: string;
  priority: 'high' | 'medium' | 'low';
  due: string;
}

export interface KanbanBoardProps {
  /** Opens the page in this state. Leave it out to start with the sample tasks. */
  initialState?: KanbanBoardState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: KanbanBoardState) => void;
  /** Called by "Try again". Reject when the tasks cannot be loaded. */
  loadTasks?: () => Promise<BoardTask[]>;
}

const COLUMNS: {id: ColumnId; title: string; dot: 'neutral' | 'accent' | 'warning' | 'success'}[] = [
  {id: 'todo', title: 'To do', dot: 'neutral'},
  {id: 'doing', title: 'In progress', dot: 'accent'},
  {id: 'review', title: 'In review', dot: 'warning'},
  {id: 'done', title: 'Done', dot: 'success'},
];

const PRIORITY = {
  high: {label: 'High', variant: 'error'},
  medium: {label: 'Medium', variant: 'warning'},
  low: {label: 'Low', variant: 'neutral'},
} as const;

// Invented sample tasks.
const SAMPLE_TASKS: BoardTask[] = [
  {id: 'T-101', column: 'todo', title: 'Draft the kickoff brief', note: 'Goals, scope and what done looks like.', priority: 'low', due: '8 Jan'},
  {id: 'T-102', column: 'todo', title: 'Collect delivery feedback', note: 'Summarise the main themes from last month.', priority: 'medium', due: '11 Jan'},
  {id: 'T-103', column: 'doing', title: 'Lay out the spring catalogue page', note: 'A first pass to share for early comments.', priority: 'high', due: '3 Jan'},
  {id: 'T-104', column: 'doing', title: 'Set up the stock count sheet', note: 'One row per item, with its shelf.', priority: 'medium', due: '4 Jan'},
  {id: 'T-105', column: 'review', title: 'Check the price list', note: 'Compare it with the latest supplier sheets.', priority: 'high', due: '2 Jan'},
  {id: 'T-106', column: 'done', title: 'Write the weekly update', note: 'Progress, blockers and next steps.', priority: 'low', due: '22 Dec'},
  {id: 'T-107', column: 'done', title: 'Order new packing tape', note: 'Forty rolls, paper based.', priority: 'low', due: '20 Dec'},
];

// Tasks added on the page are numbered from here, past any number a task already has.
const NEXT_REF = 108;

// Demo only: replace with your own call. Throw when the tasks cannot be loaded.
async function loadSampleTasks() {
  await new Promise(done => setTimeout(done, 900));
  return SAMPLE_TASKS;
}

const DRAG_TYPE = 'text/x-task';

// A note keeps the line breaks it was loaded with.
const LINES: CSSProperties = {whiteSpace: 'pre-line'};

function TaskCard({task, onMove}: {task: BoardTask; onMove: (id: string, to: ColumnId) => void}) {
  const priority = PRIORITY[task.priority];
  return (
    <div
      draggable
      data-task={task.id}
      tabIndex={-1}
      onDragStart={event => event.dataTransfer.setData(DRAG_TYPE, task.id)}
      style={{cursor: 'grab'}}>
      <Card padding={3}>
        <VStack gap={2} hAlign="stretch">
          <HStack hAlign="between" vAlign="center">
            <HStack gap={1} vAlign="center">
              <Text type="supporting" color="secondary">
                {task.id}
              </Text>
              <Badge label={priority.label} variant={priority.variant} />
            </HStack>
            <MoreMenu
              label={`Move ${task.id}`}
              size="sm"
              items={COLUMNS.filter(c => c.id !== task.column).map(c => ({
                label: `Move to ${c.title}`,
                onClick: () => onMove(task.id, c.id),
              }))}
            />
          </HStack>
          <Heading level={3}>{task.title}</Heading>
          {task.note && (
            <Text type="supporting" color="secondary" style={LINES}>
              {task.note}
            </Text>
          )}
          <Text type="supporting" color="secondary">
            Due {task.due}
          </Text>
        </VStack>
      </Card>
    </div>
  );
}

function Column({
  column,
  tasks,
  isFiltered,
  onMove,
}: {
  column: (typeof COLUMNS)[number];
  tasks: BoardTask[];
  isFiltered: boolean;
  onMove: (id: string, to: ColumnId) => void;
}) {
  const [isOver, setOver] = useState(false);
  const takes = (event: DragEvent) => event.dataTransfer.types.includes(DRAG_TYPE);
  return (
    <section
      aria-label={column.title}
      onDragOver={event => {
        if (!takes(event)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        const id = event.dataTransfer.getData(DRAG_TYPE);
        if (id) onMove(id, column.id);
      }}
      style={{
        minWidth: 0,
        borderRadius: 'var(--radius-container)',
        outline: isOver ? '2px dashed var(--color-accent)' : undefined,
      }}>
      <Card variant="muted" padding={2}>
        <VStack gap={2} hAlign="stretch">
          <HStack hAlign="between" vAlign="center" paddingInline={1} paddingBlock={1}>
            <HStack gap={2} vAlign="center">
              <StatusDot variant={column.dot} label={column.title} aria-hidden />
              <Heading level={2}>{column.title}</Heading>
            </HStack>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {tasks.length}
            </Text>
          </HStack>
          {tasks.map(task => (
            <TaskCard key={task.id} task={task} onMove={onMove} />
          ))}
          {tasks.length === 0 && (
            <HStack hAlign="center" paddingBlock={6}>
              <Text type="supporting" color="secondary">
                {isFiltered ? 'No match here' : 'No tasks here'}
              </Text>
            </HStack>
          )}
        </VStack>
      </Card>
    </section>
  );
}

const COLUMN_GRID = {minWidth: 240, max: 4, repeat: 'fill'} as const;

function BoardPage({
  initialState = 'normal',
  onStateChange,
  loadTasks = loadSampleTasks,
}: KanbanBoardProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [tasks, setTasks] = useState(initialState === 'empty' ? [] : SAMPLE_TASKS);
  const [search, setSearch] = useState('');
  const [isAdding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState(false);
  const [moved, setMoved] = useState('');
  const state: KanbanBoardState = load !== 'ready' ? load : tasks.length ? 'normal' : 'empty';
  const headingRef = useRef<HTMLHeadingElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // LOAD ON OPEN: uncomment to open with the result of your own call.
  // useEffect(() => void reload(), []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  // A moved card is mounted anew in its column, so focus follows it there.
  useEffect(() => {
    if (moved) document.querySelector<HTMLElement>(`[data-task="${moved}"]`)?.focus();
    setMoved('');
  }, [moved]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadTasks();
      if (!isOnPage.current) return;
      setTasks(loaded);
      setLoad('ready');
      announce(`${loaded.length} tasks loaded`);
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  function move(id: string, to: ColumnId) {
    const task = tasks.find(t => t.id === id);
    if (!task || task.column === to) return;
    // The task goes to the end of its new column.
    setTasks([...tasks.filter(t => t.id !== id), {...task, column: to}]);
    setMoved(id);
    announce(`${id} moved to ${COLUMNS.find(c => c.id === to)!.title}`);
  }

  function addTask() {
    const name = title.trim();
    if (!name) {
      setTitleError(true);
      return;
    }
    let ref = NEXT_REF;
    while (tasks.some(t => t.id === `T-${ref}`)) ref += 1;
    const id = `T-${ref}`;
    setTasks([...tasks, {id, column: 'todo', title: name, note: '', priority: 'medium', due: 'not set'}]);
    setSearch('');
    setTitle('');
    setAdding(false);
    setMoved(id);
    announce(`${id} added to To do`);
  }

  const wanted = search.trim().toLowerCase();
  const shown = tasks.filter(t => `${t.id} ${t.title} ${t.note}`.toLowerCase().includes(wanted));
  const isUsable = state === 'normal' || state === 'empty';

  return (
    <Layout
      height="auto"
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          <VStack gap={4} hAlign="stretch">
            <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
              <HStack gap={2} vAlign="center">
                <Heading level={1} ref={headingRef} tabIndex={-1}>
                  Sprint board
                </Heading>
                {state === 'normal' && <Badge label={tasks.length} />}
              </HStack>
              {isUsable && (
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <TextInput
                    label="Search tasks"
                    isLabelHidden
                    placeholder="Search tasks"
                    startIcon="search"
                    hasClear
                    value={search}
                    onChange={setSearch}
                  />
                  <Button ref={addRef} label="Add task" variant="primary" onClick={() => setAdding(true)} />
                </HStack>
              )}
            </HStack>

            {isAdding && isUsable && (
              <Card padding={3}>
                <form
                  noValidate
                  onSubmit={event => {
                    event.preventDefault();
                    addTask();
                  }}>
                  <VStack gap={3} hAlign="stretch">
                    <TextInput
                      label="Title of the new task"
                      hasAutoFocus
                      value={title}
                      onChange={next => {
                        setTitle(next);
                        setTitleError(false);
                      }}
                      status={titleError ? {type: 'error', message: 'Enter a title.'} : undefined}
                    />
                    <HStack gap={2}>
                      <Button type="submit" label="Add to To do" variant="primary" />
                      <Button
                        label="Cancel"
                        onClick={() => {
                          // Before the form goes, and the focus with it.
                          addRef.current?.focus();
                          setAdding(false);
                          setTitle('');
                          setTitleError(false);
                        }}
                      />
                    </HStack>
                  </VStack>
                </form>
              </Card>
            )}

            {state === 'error' && (
              <Banner
                role="alert"
                status="error"
                title="The board could not be loaded"
                description="Check your connection, then try again."
                endContent={
                  <Button
                    label="Try again"
                    size="sm"
                    onClick={() => {
                      headingRef.current?.focus();
                      void reload();
                    }}
                  />
                }
              />
            )}

            {state === 'loading' && (
              <Grid columns={COLUMN_GRID} gap={3} aria-busy="true">
                {[0, 1, 2, 3].map(i => (
                  <VStack key={i} gap={2} hAlign="stretch">
                    <Skeleton height={32} index={i} />
                    <Skeleton height={120} index={i + 1} />
                    <Skeleton height={120} index={i + 2} />
                  </VStack>
                ))}
              </Grid>
            )}

            {state === 'empty' && (
              <EmptyState
                headingLevel={2}
                title="No tasks in this sprint"
                description="Add the first one to start the board."
                actions={<Button label="Add the first task" onClick={() => setAdding(true)} />}
              />
            )}

            {state === 'normal' && (
              <>
                {wanted && (
                  <Text role="status" color="secondary">
                    {shown.length} of {tasks.length} tasks match “{search.trim()}”
                  </Text>
                )}
                <Grid columns={COLUMN_GRID} gap={3} align="start">
                  {COLUMNS.map(column => (
                    <Column
                      key={column.id}
                      column={column}
                      tasks={shown.filter(t => t.column === column.id)}
                      isFiltered={wanted !== ''}
                      onMove={move}
                    />
                  ))}
                </Grid>
              </>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function KanbanBoard(props: KanbanBoardProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      {/* Its own colours and alignment, so that the page stays readable where a
          new Vite project's index.css is kept, also in dark mode. */}
      <div
        style={
          {
            '--text-h': 'var(--color-text-primary)',
            background: 'var(--color-background-surface)',
            color: 'var(--color-text-primary)',
            textAlign: 'start',
            letterSpacing: 'normal',
            minHeight: '100dvh',
          } as CSSProperties
        }>
          <BoardPage {...props} />
      </div>
    </Theme>
  );
}
