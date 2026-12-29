/*
 * Messages, based on the "messaging-shell" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To connect your own, change these: loadSampleThreads (or pass the
 * loadThreads prop), sendSample (or pass the send prop), SAMPLE_THREADS,
 * UNSENT_TEXT (shown when the page is opened in the state Unsent), the time
 * format ('en-GB', in deliver), and the line under LOAD ON OPEN, which you
 * uncomment to load when the page opens. New messages from other people are not
 * fetched: add that yourself. The people and messages are invented. The sample
 * send reaches nobody, so the page says "This is a demo: nobody receives what you
 * send": take that out, where it is shown and where it is announced. It fails for
 * a message with the word "fail".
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
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type MessagesState = 'normal' | 'loading' | 'empty' | 'error' | 'unsent';

/** A message of the signed-in person, or of somebody else, who is then named. */
export type Message = {id: string; text: string; at: string} & (
  | {isMine: true}
  | {isMine: false; from: string}
);

export interface Thread {
  id: string;
  name: string;
  unread: number;
  /** More than one other person writes here, so each of their messages is named. */
  isGroup?: boolean;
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

const mine = (id: string, at: string, text: string): Message => ({id, isMine: true, at, text});
const theirs = (id: string, from: string, at: string, text: string): Message => ({
  id,
  isMine: false,
  from,
  at,
  text,
});

// Invented conversations.
const SAMPLE_THREADS: Thread[] = [
  {
    id: 'crew',
    name: 'Saturday crew',
    unread: 0,
    isGroup: true,
    messages: [
      theirs('1', 'Ines Moreau', '09:12', 'The forecast for Saturday looks calm. Shall we leave at eight?'),
      mine('2', '09:15', 'Eight works. I will bring the spare rope.'),
      theirs('3', 'Sam Okafor', '09:16', 'Great. Can somebody pack lunch?'),
      mine('4', '09:20', 'I can. Sandwiches and fruit.'),
    ],
  },
  {
    id: 'ines',
    name: 'Ines Moreau',
    unread: 2,
    messages: [
      theirs('5', 'Ines Moreau', 'Mon', 'The new lamps arrived at the shop.'),
      theirs('6', 'Ines Moreau', 'Mon', 'Do you want me to put two aside for you?'),
    ],
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    unread: 0,
    messages: [
      mine('7', '12 Dec', 'Did the invoice reach you?'),
      theirs('8', 'Sam Okafor', '12 Dec', 'Yes, paid this morning. Thanks!'),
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

type Outgoing = {
  threadId: string;
  text: string;
  isFailed: boolean;
  key: number;
  /** The failure was announced while the conversation was not on screen. */
  isTold?: boolean;
};

function ThreadList({
  threads,
  failed,
  openId,
  onOpen,
}: {
  threads: Thread[];
  /** The conversations that hold a message which was not sent. */
  failed: string[];
  openId: string;
  onOpen: (id: string) => void;
}) {
  return (
    <List>
      {threads.map(thread => (
        <ListItem
          key={thread.id}
          // Not a plain string, which the list would cut to one line.
          label={<Text style={{overflowWrap: 'anywhere'}}>{thread.name}</Text>}
          description={
            <Text type="supporting" color="secondary" maxLines={2}>
              {thread.messages.at(-1)?.text ?? 'No messages yet'}
            </Text>
          }
          isSelected={thread.id === openId}
          startContent={<Avatar name={thread.name} size="sm" />}
          endContent={
            failed.includes(thread.id) ? (
              <Badge variant="error" label="Not sent" />
            ) : thread.unread ? (
              <Badge variant="info" label={`${thread.unread} new`} />
            ) : undefined
          }
          onClick={() => onOpen(thread.id)}
        />
      ))}
    </List>
  );
}

const BORDER = '1px solid var(--color-border)';

// My own messages are filled with the accent colour, so that they are told apart
// from those of others by more than their side, in light and in dark mode.
const MINE: CSSProperties = {background: 'var(--color-accent)', color: 'var(--color-on-accent)'};

// A message keeps the line breaks it was written with.
const LINES: CSSProperties = {whiteSpace: 'pre-wrap'};

const NARROW = '(max-width: 767px)';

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
    initialState === 'unsent'
      ? [{threadId: SAMPLE_THREADS[0]?.id ?? '', text: UNSENT_TEXT, isFailed: true, key: 0}]
      : [],
  );
  const [openId, setOpenId] = useState(SAMPLE_THREADS[0]?.id ?? '');
  // On a narrow screen one of the list and the conversation is shown.
  const [isReading, setReading] = useState(initialState === 'unsent');
  const [search, setSearch] = useState('');
  // One for each conversation, so that nothing typed is lost or sent to another.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const isNarrow = useMediaQuery(NARROW);
  const heading = useRef<HTMLHeadingElement>(null);
  const threadHeading = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  // What had the focus in the composer when the reader left the window.
  const leftIn = useRef<EventTarget | null>(null);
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

  // On a narrow screen the list and the conversation replace each other, and the
  // control that had the focus goes with the one that left.
  const wasReading = useRef(isReading);
  useEffect(() => {
    if (wasReading.current === isReading) return;
    wasReading.current = isReading;
    if (isNarrow) (isReading ? threadHeading : heading).current?.focus();
  }, [isReading, isNarrow]);

  async function reload() {
    setLoad('loading');
    try {
      const loaded = await loadThreads();
      if (!isOnPage.current) return;
      setThreads(loaded);
      setOpenId(loaded[0]?.id ?? '');
      setLoad('ready');
      announce(`${loaded.length} ${loaded.length === 1 ? 'conversation' : 'conversations'} loaded`);
    } catch {
      if (isOnPage.current) setLoad('error');
    }
  }

  // Which conversation is on screen when a send comes back.
  const onScreen = useRef<string | undefined>(undefined);

  async function deliver(item: Outgoing) {
    setOutgoing(current => [
      ...current.filter(o => o.key !== item.key),
      {...item, isFailed: false, isTold: false},
    ]);
    try {
      await send(item.threadId, item.text);
      if (!isOnPage.current) return;
      const at = new Date().toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
      setThreads(current =>
        current.map(t =>
          t.id === item.threadId
            ? {...t, messages: [...t.messages, mine(`new-${item.key}`, at, item.text)]}
            : t,
        ),
      );
      setOutgoing(current => current.filter(o => o.key !== item.key));
      // Demo only: take out the second sentence once your call sends.
      announce('Message sent. This is a demo: nobody receives what you send.');
    } catch {
      if (!isOnPage.current) return;
      // The line under the message says it to who sees the conversation. Anyone
      // else is told here, and the line does not say it a second time.
      const isAway = onScreen.current !== item.threadId;
      if (isAway) {
        const name = threads.find(t => t.id === item.threadId)?.name;
        announce(`Not sent: your message to ${name}.`, 'assertive');
      }
      setOutgoing(current =>
        current.map(o => (o.key === item.key ? {...o, isFailed: true, isTold: isAway} : o)),
      );
    }
  }

  function open(id: string) {
    setOpenId(id);
    setReading(true);
  }

  const thread = threads.find(t => t.id === openId) ?? threads[0];
  const waiting = outgoing.filter(o => o.threadId === thread?.id);
  const shown = threads.filter(t => t.name.toLowerCase().includes(search.trim().toLowerCase()));
  const showList = !isNarrow || !isReading;
  const showThread = !isNarrow || isReading;

  useEffect(() => {
    onScreen.current = showThread ? thread?.id : undefined;
  });

  // A conversation on screen has been read, also one that opened by itself.
  const unreadShown = showThread && thread?.unread ? thread.id : '';
  useEffect(() => {
    // The first render does not know the width yet, so the screen is asked.
    if (!unreadShown || (!isReading && window.matchMedia(NARROW).matches)) return;
    setThreads(current => current.map(t => (t.id === unreadShown ? {...t, unread: 0} : t)));
  }, [unreadShown, isReading]);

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
                <ThreadList
                  threads={shown}
                  failed={outgoing.filter(o => o.isFailed).map(o => o.threadId)}
                  openId={isNarrow ? '' : thread.id}
                  onOpen={open}
                />
                {!shown.length && <Text color="secondary">No conversation has that name.</Text>}
              </>
            )}
          </VStack>
        </nav>
      )}
      {showThread && (state === 'normal' || state === 'unsent') && (
        <section aria-label={thread.name} style={{flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column'}}>
          <HStack gap={3} vAlign="center" paddingInline={4} paddingBlock={3} style={{borderBottom: BORDER}}>
            {isNarrow && <Button label="Back" size="sm" style={{flexShrink: 0}} onClick={() => setReading(false)} />}
            <Avatar name={thread.name} size="sm" />
            <VStack gap={0} style={{minWidth: 0}}>
              <Heading level={2} ref={threadHeading} tabIndex={-1} style={{overflowWrap: 'anywhere'}}>
                {thread.name}
              </Heading>
              {/* Demo only: take this out once your call sends. */}
              <Text type="supporting" color="secondary">
                This is a demo: nobody receives what you send.
              </Text>
            </VStack>
          </HStack>
          <div
            ref={composer}
            style={{flex: 1, minHeight: 0}}
            // Typing goes after a draft, also in a composer that was drawn again. A
            // place the reader already has in the text is left alone, and so is any
            // place when the reader comes back to the window.
            onBlur={({target}) => {
              // Only a window that is left takes the focus and leaves its holder.
              leftIn.current = document.activeElement === target ? target : null;
            }}
            onFocus={({target, relatedTarget}) => {
              if (leftIn.current === target) return;
              if (target.getAttribute('role') !== 'textbox' || target.contains(relatedTarget)) return;
              const selection = getSelection();
              if (!selection || (target.contains(selection.anchorNode) && selection.anchorOffset > 0)) return;
              selection.selectAllChildren(target);
              selection.collapseToEnd();
            }}>
            <ChatLayout
              key={thread.id}
              style={{height: '100%'}}
              composer={
                <ChatComposer
                  placeholder="Write a message"
                  value={drafts[thread.id] ?? ''}
                  onChange={text => setDrafts(current => ({...current, [thread.id]: text}))}
                  // The composer hands over trimmed text, never blank, and then
                  // empties itself.
                  onSubmit={text =>
                    void deliver({threadId: thread.id, text, isFailed: false, key: ++sent.current})
                  }
                />
              }>
              <ChatMessageList>
                {thread.messages.map(m => (
                  <ChatMessage
                    key={m.id}
                    sender={m.isMine ? 'user' : 'assistant'}
                    // Screen readers call the message by this name. It is shown only
                    // where more than one other person writes.
                    name={
                      m.isMine ? (
                        <VisuallyHidden>You</VisuallyHidden>
                      ) : thread.isGroup ? (
                        m.from
                      ) : (
                        <VisuallyHidden>{m.from}</VisuallyHidden>
                      )
                    }>
                    <ChatMessageBubble
                      style={m.isMine ? {...MINE, ...LINES} : LINES}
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
                  <ChatMessage key={item.key} sender="user" name={<VisuallyHidden>You</VisuallyHidden>}>
                    <ChatMessageBubble
                      style={{...MINE, ...LINES}}
                      metadata={
                        item.isFailed ? (
                          <HStack
                            gap={2}
                            vAlign="center"
                            role={item.isTold ? undefined : 'alert'}
                            style={{paddingTop: 4}}>
                            <Badge variant="error" label="Not sent" />
                            <Button
                              label="Send again"
                              size="sm"
                              onClick={() => {
                                // The button goes while the message is on its way.
                                composer.current?.querySelector<HTMLElement>('[role="textbox"], textarea')?.focus();
                                void deliver(item);
                              }}
                            />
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
          <MessagesPage {...props} />
      </div>
    </Theme>
  );
}
