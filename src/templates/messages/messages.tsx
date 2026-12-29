/*
 * Messages, based on the "messaging-shell" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To connect your own, change these: loadSampleThreads (or pass the
 * loadThreads prop), sendSample (or pass the send prop), and the line under
 * LOAD ON OPEN, which you uncomment to load when the page opens. New messages
 * from other people are not fetched: add that yourself. The people and messages
 * are invented, and the sample send fails for a message with the word "fail".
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

import {useEffect, useRef, useState} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {
  ChatComposer,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from '@astryxdesign/core/Chat';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useAnnounce, useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type MessagesState = 'normal' | 'loading' | 'empty' | 'error' | 'unsent';

export interface Message {
  id: string;
  /** Whether the signed-in person wrote it. */
  isMine: boolean;
  text: string;
  at: string;
}

export interface Thread {
  id: string;
  name: string;
  unread: number;
  messages: Message[];
}

export interface MessagesProps {
  /** Opens the page in this state. Leave it out to start with the sample conversations. */
  initialState?: MessagesState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: MessagesState) => void;
  /** Called by "Try again". Reject when the conversations cannot be loaded. */
  loadThreads?: () => Promise<Thread[]>;
  /** Sends a message. Reject when it was not sent. */
  send?: (threadId: string, text: string) => Promise<void>;
}

const message = (id: string, isMine: boolean, at: string, text: string): Message => ({id, isMine, at, text});

// Invented conversations.
const SAMPLE_THREADS: Thread[] = [
  {
    id: 'crew',
    name: 'Saturday crew',
    unread: 0,
    messages: [
      message('1', false, '09:12', 'The forecast for Saturday looks calm. Shall we leave at eight?'),
      message('2', true, '09:15', 'Eight works. I will bring the spare rope.'),
      message('3', false, '09:16', 'Great. Can somebody pack lunch?'),
      message('4', true, '09:20', 'I can. Sandwiches and fruit.'),
    ],
  },
  {
    id: 'ines',
    name: 'Ines Moreau',
    unread: 2,
    messages: [
      message('5', false, 'Mon', 'The new lamps arrived at the shop.'),
      message('6', false, 'Mon', 'Do you want me to put two aside for you?'),
    ],
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    unread: 0,
    messages: [
      message('7', true, '12 Dec', 'Did the invoice reach you?'),
      message('8', false, '12 Dec', 'Yes, paid this morning. Thanks!'),
    ],
  },
];

const UNSENT_TEXT = 'I am running ten minutes late.';

// Demo only: replace with your own call. Throw when they cannot be loaded.
async function loadSampleThreads() {
  await new Promise(done => setTimeout(done, 900));
  return SAMPLE_THREADS;
}

// Demo only: replace with your own call. Throw when it was not sent.
async function sendSample(_threadId: string, text: string) {
  await new Promise(done => setTimeout(done, 700));
  if (/\bfail\b/i.test(text)) throw new Error('Not sent');
}

type Outgoing = {threadId: string; text: string; isFailed: boolean; key: number};

function ThreadList({threads, openId, onOpen}: {threads: Thread[]; openId: string; onOpen: (id: string) => void}) {
  return (
    <List>
      {threads.map(thread => (
        <ListItem
          key={thread.id}
          label={thread.name}
          description={
            <Text type="supporting" color="secondary" maxLines={1}>
              {thread.messages.at(-1)?.text ?? 'No messages yet'}
            </Text>
          }
          isSelected={thread.id === openId}
          startContent={<Avatar name={thread.name} size="sm" />}
          endContent={thread.unread ? <Badge variant="info" label={`${thread.unread} new`} /> : undefined}
          onClick={() => onOpen(thread.id)}
        />
      ))}
    </List>
  );
}

const BORDER = '1px solid var(--color-border)';

function MessagesPage({
  initialState = 'normal',
  onStateChange,
  loadThreads = loadSampleThreads,
  send = sendSample,
}: MessagesProps) {
  const [load, setLoad] = useState<'ready' | 'loading' | 'error'>(
    initialState === 'loading' || initialState === 'error' ? initialState : 'ready',
  );
  const [threads, setThreads] = useState(initialState === 'empty' ? [] : SAMPLE_THREADS);
  // Messages on their way, or refused, which are not yet part of a conversation.
  const [outgoing, setOutgoing] = useState<Outgoing[]>(
    initialState === 'unsent' ? [{threadId: 'crew', text: UNSENT_TEXT, isFailed: true, key: 0}] : [],
  );
  const [openId, setOpenId] = useState('crew');
  // On a narrow screen one of the list and the conversation is shown.
  const [isReading, setReading] = useState(initialState === 'unsent');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const isNarrow = useMediaQuery('(max-width: 767px)');
  const heading = useRef<HTMLHeadingElement>(null);
  const sent = useRef(0);
  const isOnPage = useRef(true);
  const announce = useAnnounce();

  const state: MessagesState =
    load !== 'ready' ? load : !threads.length ? 'empty' : outgoing.some(o => o.isFailed) ? 'unsent' : 'normal';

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

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadThreads();
      if (!isOnPage.current) return;
      setThreads(loaded);
      setOpenId(loaded[0]?.id ?? '');
      setLoad('ready');
      announce(`${loaded.length} conversations loaded`);
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  async function deliver(item: Outgoing) {
    setOutgoing(current => [...current.filter(o => o.key !== item.key), {...item, isFailed: false}]);
    try {
      await send(item.threadId, item.text);
      if (!isOnPage.current) return;
      const at = new Date().toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
      setThreads(current =>
        current.map(t =>
          t.id === item.threadId
            ? {...t, messages: [...t.messages, message(`new-${item.key}`, true, at, item.text)]}
            : t,
        ),
      );
      setOutgoing(current => current.filter(o => o.key !== item.key));
      announce('Message sent');
    } catch {
      if (!isOnPage.current) return;
      setOutgoing(current => current.map(o => (o.key === item.key ? {...o, isFailed: true} : o)));
    }
  }

  function open(id: string) {
    setOpenId(id);
    setReading(true);
    setDraft('');
    setThreads(current => current.map(t => (t.id === id ? {...t, unread: 0} : t)));
  }

  const thread = threads.find(t => t.id === openId) ?? threads[0];
  const waiting = outgoing.filter(o => o.threadId === thread?.id);
  const shown = threads.filter(t => t.name.toLowerCase().includes(search.trim().toLowerCase()));
  const showList = !isNarrow || !isReading;
  const showThread = !isNarrow || isReading;

  return (
    <main style={{height: '100dvh', display: 'flex', minWidth: 0}}>
      {showList && (
        <nav
          aria-label="Conversations"
          style={{
            width: isNarrow ? '100%' : 300,
            flexShrink: 0,
            overflowY: 'auto',
            borderInlineEnd: isNarrow ? undefined : BORDER,
          }}>
          <VStack gap={3} padding={3} hAlign="stretch">
            <Heading level={1} ref={heading} tabIndex={-1}>
              Messages
            </Heading>
            {state === 'error' && (
              <Banner
                role="alert"
                status="error"
                title="Messages could not be loaded"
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
              <VStack gap={3} hAlign="stretch" aria-busy="true">
                {[0, 1, 2, 3].map(i => (
                  <Skeleton key={i} height={44} index={i} />
                ))}
              </VStack>
            )}
            {state === 'empty' && (
              <EmptyState
                headingLevel={2}
                isCompact
                title="No conversations yet"
                description="They appear here when somebody writes to you."
              />
            )}
            {(state === 'normal' || state === 'unsent') && (
              <>
                <TextInput
                  label="Search conversations"
                  isLabelHidden
                  placeholder="Search by name"
                  startIcon="search"
                  hasClear
                  value={search}
                  onChange={setSearch}
                />
                <ThreadList threads={shown} openId={isNarrow ? '' : thread.id} onOpen={open} />
                {!shown.length && <Text color="secondary">No conversation has that name.</Text>}
              </>
            )}
          </VStack>
        </nav>
      )}
      {showThread && (state === 'normal' || state === 'unsent') && (
        <section aria-label={thread.name} style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
          <HStack gap={3} vAlign="center" paddingInline={4} paddingBlock={3} style={{borderBottom: BORDER}}>
            {isNarrow && <Button label="Back" size="sm" onClick={() => setReading(false)} />}
            <Avatar name={thread.name} size="sm" />
            <Heading level={2}>{thread.name}</Heading>
          </HStack>
          <div style={{flex: 1, minHeight: 0}}>
            <ChatLayout
              key={thread.id}
              style={{height: '100%'}}
              composer={
                <ChatComposer
                  placeholder={`Message ${thread.name}`}
                  value={draft}
                  onChange={setDraft}
                  onSubmit={text => {
                    if (!text.trim()) return;
                    setDraft('');
                    void deliver({threadId: thread.id, text: text.trim(), isFailed: false, key: ++sent.current});
                  }}
                />
              }>
              <ChatMessageList>
                {thread.messages.map(m => (
                  <ChatMessage key={m.id} sender={m.isMine ? 'user' : 'assistant'}>
                    <ChatMessageBubble
                      metadata={
                        <Text type="supporting" color="secondary">
                          {m.at}
                        </Text>
                      }>
                      {m.text}
                    </ChatMessageBubble>
                  </ChatMessage>
                ))}
                {waiting.map(item => (
                  <ChatMessage key={item.key} sender="user">
                    <ChatMessageBubble
                      metadata={
                        item.isFailed ? (
                          <HStack gap={2} vAlign="center" role="alert">
                            <Badge variant="error" label="Not sent" />
                            <Button label="Send again" size="sm" onClick={() => void deliver(item)} />
                          </HStack>
                        ) : (
                          <Text type="supporting" color="secondary">
                            Sending…
                          </Text>
                        )
                      }>
                      {item.text}
                    </ChatMessageBubble>
                  </ChatMessage>
                ))}
              </ChatMessageList>
            </ChatLayout>
          </div>
        </section>
      )}
      {!isNarrow && state !== 'normal' && state !== 'unsent' && (
        <VStack hAlign="center" vAlign="center" style={{flex: 1, justifyContent: 'center'}}>
          <Text color="secondary">
            {state === 'loading' ? 'Loading…' : 'No conversation to show.'}
          </Text>
        </VStack>
      )}
    </main>
  );
}

export default function Messages(props: MessagesProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <MessagesPage {...props} />
    </Theme>
  );
}
