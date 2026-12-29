/*
 * AI chat, based on the "ai-chat" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * THERE IS NO AI SERVICE. replyWithSample answers with made-up text on the
 * page. To connect yours, change these: replyWithSample (or pass the reply
 * prop), SAMPLE_MESSAGES (the conversation the page opens on), SUGGESTIONS,
 * UNANSWERED (the last message when the page is opened as replying or failed),
 * the name "Deck helper" and the sentence "Replies here are made up: no AI
 * service is connected." of the empty screen. The sample reply fails for a
 * message with the word "fail" in it. Keep any API key on your server, never in
 * this file. A picture in a reply is not fetched: its description is shown, or
 * the word "picture" where it has none.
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
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {
  ChatComposer,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
} from '@astryxdesign/core/Chat';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type AiChatState = 'normal' | 'empty' | 'replying' | 'error';

export interface Turn {
  from: 'you' | 'helper';
  text: string;
}

export interface AiChatProps {
  /** Opens the page in this state. Leave it out to start with the sample conversation. */
  initialState?: AiChatState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: AiChatState) => void;
  /**
   * Answers the last message, as Markdown. Reject when there is no answer. The
   * signal is aborted when the reader presses stop.
   */
  reply?: (conversation: Turn[], signal: AbortSignal) => Promise<string>;
}

// Invented conversation.
const SAMPLE_MESSAGES: Turn[] = [
  {from: 'you', text: 'I want to oil an oak serving board. What do I need?'},
  {
    from: 'helper',
    text: 'Three things:\n\n1. A food-safe oil, such as mineral oil\n2. A soft, lint-free cloth\n3. Fine sandpaper, if the grain feels rough\n\nOil it thinly, wait twenty minutes, then wipe off what is left.',
  },
  {from: 'you', text: 'How often should I do it again?'},
  {from: 'helper', text: 'About **once a month**, or sooner when the wood looks dry or water no longer beads on it.'},
];

const SUGGESTIONS = [
  'How do I coil a rope so it does not tangle?',
  'What should I pack for a day on the water?',
  'How do I clean an enamel mug?',
];

const UNANSWERED: Turn = {from: 'you', text: 'Can you check the tide times for Saturday?'};

// Demo only: replace with a call to your own server.
async function replyWithSample(conversation: Turn[], signal: AbortSignal) {
  await new Promise((done, stop) => {
    const timer = setTimeout(done, 1200);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      stop(new Error('Stopped'));
    });
  });
  const asked = conversation.at(-1)!.text;
  if (/\bfail\b/i.test(asked)) throw new Error('No reply');
  return `This is a made-up reply: no AI service is connected.\n\nYou asked: “${asked.slice(0, 120)}”. A real helper would answer here.`;
}

// A long suggestion wraps in its button instead of running off the side. A short
// one keeps the height the button has anyway.
const WRAP: CSSProperties = {
  maxWidth: '100%',
  height: 'auto',
  minHeight: 32,
  paddingBlock: 6,
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
};

// A message keeps the line breaks it was written with.
const LINES: CSSProperties = {whiteSpace: 'pre-wrap'};

// A reply is not the page's own text. A picture it names would be fetched as soon
// as it is shown, from any address, so only its description is shown.
const NO_PICTURES = {image: ({alt}: {alt: string}) => <span>[{alt || 'picture'}]</span>};

function Messages({turns, isReplying}: {turns: Turn[]; isReplying: boolean}) {
  return (
    <ChatMessageList>
      {turns.map((turn, index) => (
        <ChatMessage
          key={index}
          sender={turn.from === 'you' ? 'user' : 'assistant'}
          avatar={turn.from === 'you' ? undefined : <Avatar name="Deck helper" size="sm" />}>
          <ChatMessageBubble
            variant={turn.from === 'you' ? undefined : 'ghost'}
            style={turn.from === 'you' ? LINES : undefined}>
            {turn.from === 'you' ? (
              turn.text
            ) : (
              <Markdown density="compact" components={NO_PICTURES}>
                {turn.text}
              </Markdown>
            )}
          </ChatMessageBubble>
        </ChatMessage>
      ))}
      {isReplying && (
        <ChatMessage sender="assistant" avatar={<Avatar name="Deck helper" size="sm" />}>
          <ChatMessageBubble variant="ghost">
            <HStack gap={2} vAlign="center">
              <Spinner size="sm" />
              <Text color="secondary">Writing a reply…</Text>
            </HStack>
          </ChatMessageBubble>
        </ChatMessage>
      )}
    </ChatMessageList>
  );
}

function ChatPage({initialState = 'normal', onStateChange, reply = replyWithSample}: AiChatProps) {
  const [turns, setTurns] = useState<Turn[]>(() =>
    initialState === 'empty'
      ? []
      : initialState === 'normal'
        ? SAMPLE_MESSAGES
        : [...SAMPLE_MESSAGES, UNANSWERED],
  );
  const [send, setSend] = useState<'idle' | 'replying' | 'error'>(
    initialState === 'replying' || initialState === 'error' ? initialState : 'idle',
  );
  const [draft, setDraft] = useState('');
  // The request that is running. A new one, a stop or leaving the page ends it.
  const running = useRef<AbortController | null>(null);
  const announce = useAnnounce();
  const composer = useRef<HTMLDivElement>(null);
  // A suggestion and "Try again" go once they are pressed, so the focus moves on.
  const focusComposer = () =>
    composer.current?.querySelector<HTMLElement>('[role="textbox"], textarea')?.focus();
  const state: AiChatState = send !== 'idle' ? send : turns.length ? 'normal' : 'empty';

  useEffect(() => () => running.current?.abort(), []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  async function answer(conversation: Turn[]) {
    running.current?.abort();
    const request = new AbortController();
    running.current = request;
    setSend('replying');
    try {
      const text = await reply(conversation, request.signal);
      if (request.signal.aborted) return;
      setTurns([...conversation, {from: 'helper', text}]);
      setSend('idle');
      // The log reads the reply itself out; this only says that it has come.
      announce('Deck helper replied');
    } catch {
      if (!request.signal.aborted) setSend('error');
    }
  }

  // The composer hands over trimmed text, never blank, and then empties itself.
  function ask(text: string) {
    if (send === 'replying') {
      // Not asked yet: put it back once the composer has emptied itself.
      queueMicrotask(() => setDraft(text));
      return;
    }
    const next: Turn[] = [...turns, {from: 'you', text}];
    setTurns(next);
    void answer(next);
  }

  function stop() {
    running.current?.abort();
    setSend('idle');
    announce('Stopped');
  }

  function startAgain() {
    running.current?.abort();
    setTurns([]);
    setDraft('');
    setSend('idle');
  }

  return (
    <main style={{height: '100dvh', display: 'flex', flexDirection: 'column'}}>
      <HStack
        hAlign="between"
        vAlign="center"
        gap={3}
        paddingInline={4}
        paddingBlock={3}
        style={{borderBottom: '1px solid var(--color-border)'}}>
        <Heading level={1} style={{minWidth: 0, overflowWrap: 'anywhere'}}>
          Deck helper
        </Heading>
        <Button label="New chat" style={{flexShrink: 0}} isDisabled={!turns.length} onClick={startAgain} />
      </HStack>
      <div style={{flex: 1, minHeight: 0, width: '100%', maxWidth: 760, marginInline: 'auto'}}>
        <ChatLayout
          style={{height: '100%'}}
          emptyState={
            turns.length ? undefined : (
              <VStack gap={3} hAlign="center" padding={4}>
                <Heading level={2}>What can I help with?</Heading>
                <Text color="secondary" justify="center">
                  Replies here are made up: no AI service is connected.
                </Text>
                {SUGGESTIONS.map((suggestion, index) => (
                  <Button
                    key={index}
                    label={suggestion}
                    style={WRAP}
                    onClick={() => {
                      focusComposer();
                      ask(suggestion);
                    }}
                  />
                ))}
              </VStack>
            )
          }
          composer={
            <VStack ref={composer} gap={2} hAlign="stretch">
              {send === 'error' && (
                <Banner
                  role="alert"
                  status="error"
                  title="No reply came"
                  description="Your message is kept."
                  endContent={
                    <Button
                      label="Try again"
                      size="sm"
                      onClick={() => {
                        focusComposer();
                        void answer(turns);
                      }}
                    />
                  }
                />
              )}
              <ChatComposer
                placeholder="Ask a question"
                value={draft}
                onChange={setDraft}
                onSubmit={ask}
                isStopShown={send === 'replying'}
                onStop={stop}
              />
            </VStack>
          }>
          {turns.length ? <Messages turns={turns} isReplying={send === 'replying'} /> : null}
        </ChatLayout>
      </div>
    </main>
  );
}

export default function AiChat(props: AiChatProps) {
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
          <ChatPage {...props} />
      </div>
    </Theme>
  );
}
