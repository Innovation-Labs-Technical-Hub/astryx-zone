/*
 * File explorer, based on the "file-explorer" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To show your own files, change these: loadSampleFiles (or pass the loadFiles
 * prop), the name of the top folder (ROOT_NAME), and the line under LOAD ON
 * OPEN, which you uncomment to load when the page opens. A new folder exists on
 * the page only: save it in addFolder. The files are invented; none is opened or
 * downloaded.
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

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type FileExplorerState = 'normal' | 'loading' | 'empty' | 'no-match' | 'error';

export interface FileEntry {
  id: string;
  /** The folder it is in, or null at the top. */
  parent: string | null;
  name: string;
  kind: 'folder' | 'file';
  /** Bytes; 0 for a folder. */
  size: number;
  /** YYYY-MM-DD */
  changed: string;
}

export interface FileExplorerProps {
  /** Opens the page in this state. Leave it out to start with the sample files. */
  initialState?: FileExplorerState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: FileExplorerState) => void;
  /** Called by "Try again". Reject when the files cannot be loaded. */
  loadFiles?: () => Promise<FileEntry[]>;
}

const ROOT_NAME = 'Shared files';

const folder = (id: string, parent: string | null, name: string, changed: string): FileEntry => ({
  id,
  parent,
  name,
  changed,
  kind: 'folder',
  size: 0,
});
const file = (id: string, parent: string | null, name: string, size: number, changed: string): FileEntry => ({
  id,
  parent,
  name,
  size,
  changed,
  kind: 'file',
});

// Invented sample files.
const SAMPLE_FILES: FileEntry[] = [
  folder('cat', null, 'Catalogue', '2026-12-21'),
  folder('inv', null, 'Invoices', '2026-12-18'),
  folder('new', null, 'New season', '2026-12-02'),
  file('plan', null, 'Opening hours.pdf', 84_000, '2026-12-27'),
  file('list', null, 'Price list.xlsx', 46_500, '2026-12-22'),
  file('notes', null, 'Stock count notes.txt', 2_300, '2026-11-30'),
  folder('photos', 'cat', 'Photos', '2026-12-20'),
  file('spring', 'cat', 'Spring catalogue draft.pdf', 2_400_000, '2026-12-21'),
  file('lamp', 'photos', 'Brass deck lamp.jpg', 1_800_000, '2026-12-19'),
  file('mug', 'photos', 'Enamel mug.jpg', 950_000, '2026-12-20'),
  file('i1', 'inv', 'Invoice 1041.pdf', 120_000, '2026-12-05'),
  file('i2', 'inv', 'Invoice 1042.pdf', 118_000, '2026-12-18'),
];

// Demo only: replace with your own call. Throw when the files cannot be loaded.
async function loadSampleFiles() {
  await new Promise(done => setTimeout(done, 900));
  return SAMPLE_FILES;
}

const SORTS = [
  {value: 'name', label: 'Name'},
  {value: 'newest', label: 'Newest first'},
  {value: 'largest', label: 'Largest first'},
];

const day = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'});
const formatDay = (entry: FileEntry) => day.format(new Date(entry.changed));
const formatSize = (bytes: number) =>
  bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;

// A long folder name wraps in its button instead of running off the side.
const WRAP: CSSProperties = {maxWidth: '100%', height: 'auto', whiteSpace: 'normal', overflowWrap: 'anywhere'};

function EntryIcon({kind}: {kind: FileEntry['kind']}) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden style={{color: 'var(--color-text-secondary)'}}>
      {kind === 'folder' ? (
        <path fill="currentColor" d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      ) : (
        <path fill="none" stroke="currentColor" strokeWidth="1.6" d="M6 3h8l5 5v13H6zM14 3v5h5" />
      )}
    </svg>
  );
}

function ExplorerPage({
  initialState = 'normal',
  onStateChange,
  loadFiles = loadSampleFiles,
}: FileExplorerProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [files, setFiles] = useState(SAMPLE_FILES);
  // "New season" has nothing in it.
  const [folderId, setFolderId] = useState<string | null>(initialState === 'empty' ? 'new' : null);
  const [search, setSearch] = useState(initialState === 'no-match' ? 'tax return' : '');
  const [sort, setSort] = useState('name');
  const [chosenId, setChosenId] = useState('');
  const [isAdding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const newFolderRef = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const added = useRef(0);
  const isOnPage = useRef(true);
  const announce = useAnnounce();

  const path: FileEntry[] = [];
  for (let at = files.find(f => f.id === folderId); at; at = files.find(f => f.id === at!.parent)) {
    path.unshift(at);
  }
  const inside = files.filter(f => f.parent === folderId);
  const wanted = search.trim().toLowerCase();
  const shown = inside
    .filter(f => f.name.toLowerCase().includes(wanted))
    .sort(
      (a, b) =>
        // Folders stay above files in every order.
        Number(b.kind === 'folder') - Number(a.kind === 'folder') ||
        (sort === 'newest' ? b.changed.localeCompare(a.changed) : sort === 'largest' ? b.size - a.size : 0) ||
        a.name.localeCompare(b.name),
    );
  const chosen = shown.find(f => f.id === chosenId);
  const state: FileExplorerState =
    load !== 'ready' ? load : !inside.length ? 'empty' : !shown.length ? 'no-match' : 'normal';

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

  // Focus goes to the name of a newly opened folder, but never when the page opens.
  const shownFolder = useRef(folderId);
  useEffect(() => {
    if (shownFolder.current === folderId) return;
    shownFolder.current = folderId;
    heading.current?.focus();
  }, [folderId]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadFiles();
      if (!isOnPage.current) return;
      setFiles(loaded);
      setFolderId(null);
      setLoad('ready');
      announce(`${loaded.length} items loaded`);
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  function open(id: string | null) {
    setFolderId(id);
    setSearch('');
    setChosenId('');
    setAdding(false);
    setName('');
    setNameError('');
  }

  function addFolder() {
    const wantedName = name.trim();
    const problem = !wantedName
      ? 'Enter a name.'
      : inside.some(f => f.name.toLowerCase() === wantedName.toLowerCase())
        ? 'Something here already has that name.'
        : '';
    setNameError(problem);
    if (problem) return;
    // The day where the reader is, as YYYY-MM-DD. toISOString gives the day in UTC.
    const today = new Date().toLocaleDateString('sv-SE');
    newFolderRef.current?.focus();
    setFiles([...files, folder(`added-${++added.current}`, folderId, wantedName, today)]);
    setSearch('');
    setName('');
    setAdding(false);
    announce(`Folder ${wantedName} added`);
  }

  const isUsable = load === 'ready';

  return (
    <Layout
      height="auto"
      contentWidth={1100}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          <VStack gap={4} hAlign="stretch">
            <VStack gap={1}>
              <Heading level={1} ref={heading} tabIndex={-1}>
                {path.at(-1)?.name ?? ROOT_NAME}
              </Heading>
              {path.length > 0 && (
                <HStack gap={1} vAlign="center" wrap="wrap">
                  <Button label={ROOT_NAME} size="sm" variant="ghost" style={WRAP} onClick={() => open(null)} />
                  {path.slice(0, -1).map(f => (
                    <Button key={f.id} label={f.name} size="sm" variant="ghost" style={WRAP} onClick={() => open(f.id)} />
                  ))}
                </HStack>
              )}
            </VStack>

            {isUsable && (
              <HStack gap={3} vAlign="center" wrap="wrap">
                <TextInput
                  label="Search this folder"
                  isLabelHidden
                  placeholder="Search this folder"
                  startIcon="search"
                  hasClear
                  value={search}
                  onChange={setSearch}
                />
                <Selector label="Sort by" isLabelHidden options={SORTS} value={sort} onChange={setSort} />
                <Button ref={newFolderRef} label="New folder" onClick={() => setAdding(true)} />
              </HStack>
            )}

            {isAdding && isUsable && (
              <Card padding={3}>
                <form
                  noValidate
                  onSubmit={event => {
                    event.preventDefault();
                    addFolder();
                  }}>
                  <VStack gap={3} hAlign="stretch">
                    <TextInput
                      label="Name of the folder"
                      hasAutoFocus
                      value={name}
                      onChange={next => {
                        setName(next);
                        setNameError('');
                      }}
                      status={nameError ? {type: 'error', message: nameError} : undefined}
                    />
                    <HStack gap={2}>
                      <Button type="submit" label="Create folder" variant="primary" />
                      <Button
                        label="Cancel"
                        onClick={() => {
                          // Before the form goes, and the focus with it.
                          newFolderRef.current?.focus();
                          setAdding(false);
                          setName('');
                          setNameError('');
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
                title="The files could not be loaded"
                description="Check your connection, then try again."
                endContent={
                  <Button
                    label="Try again"
                    size="sm"
                    onClick={() => {
                      heading.current?.focus();
                      void reload();
                    }}
                  />
                }
              />
            )}
            {state === 'loading' && (
              <VStack gap={2} hAlign="stretch" aria-busy="true">
                {[0, 1, 2, 3, 4, 5].map(i => (
                  <Skeleton key={i} height={48} index={i} />
                ))}
              </VStack>
            )}
            {state === 'empty' && (
              <EmptyState
                headingLevel={2}
                title="This folder is empty"
                description="Add a folder, or go back up."
              />
            )}
            {state === 'no-match' && (
              <EmptyState
                headingLevel={2}
                title="Nothing here has that name"
                description="The search looks in this folder only."
                actions={
                  <Button
                    label="Clear search"
                    onClick={() => {
                      heading.current?.focus();
                      setSearch('');
                    }}
                  />
                }
              />
            )}
            {state === 'normal' && (
              <HStack gap={4} vAlign="start" wrap="wrap">
                <div ref={list} style={{flex: '1 1 320px', minWidth: 0}}>
                  <List hasDividers>
                    {shown.map(entry => (
                      <ListItem
                        key={entry.id}
                        // Not a plain string, which the list would cut to one line.
                        label={<Text style={{overflowWrap: 'anywhere'}}>{entry.name}</Text>}
                        description={
                          entry.kind === 'folder'
                            ? `Folder, ${formatDay(entry)}`
                            : `${formatSize(entry.size)}, ${formatDay(entry)}`
                        }
                        startContent={<EntryIcon kind={entry.kind} />}
                        isSelected={entry.id === chosenId}
                        onClick={() => (entry.kind === 'folder' ? open(entry.id) : setChosenId(entry.id))}
                      />
                    ))}
                  </List>
                </div>
                {chosen && (
                  <section aria-label="Details" style={{flex: '0 1 320px', minWidth: 260}}>
                    <Card padding={4}>
                      <VStack gap={3} hAlign="stretch">
                        <Heading level={2}>{chosen.name}</Heading>
                        <MetadataList>
                          <MetadataListItem label="Size">{formatSize(chosen.size)}</MetadataListItem>
                          <MetadataListItem label="Changed">{formatDay(chosen)}</MetadataListItem>
                          <MetadataListItem label="Folder">{path.at(-1)?.name ?? ROOT_NAME}</MetadataListItem>
                        </MetadataList>
                        <Button
                          label="Close details"
                          onClick={() => {
                            // Back to the row the details were opened from.
                            list.current?.querySelectorAll('li')[shown.indexOf(chosen)]?.querySelector('button')?.focus();
                            setChosenId('');
                          }}
                        />
                      </VStack>
                    </Card>
                  </section>
                )}
              </HStack>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function FileExplorer(props: FileExplorerProps) {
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
          <ExplorerPage {...props} />
      </div>
    </Theme>
  );
}
