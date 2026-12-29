/*
 * Landing page, based on the "centered-hero" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To make it yours, change these: joinSampleList (or pass the join prop), the
 * name "Harbour Supplies", the headline and the text under it, FEATURES, REFUSAL
 * (shown when your call fails without a message), the
 * picture (Scene draws it: use an img there) and SAMPLE_EMAIL, which only fills
 * the field when the page is opened in the state Sending, Error or Done. The sample
 * call sends nothing and refuses addresses at "example.org", so the thanks says
 * "This is a demo, so nothing was sent": take that out, where it is shown and
 * where it is announced.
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
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type LandingPageState = 'normal' | 'missing' | 'sending' | 'error' | 'done';

export interface LandingPageProps {
  /** Opens the page in this state. Leave it out to start with an empty field. */
  initialState?: LandingPageState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: LandingPageState) => void;
  /** Takes the address. Reject with a message to show why it was not taken. */
  join?: (email: string) => Promise<void>;
}

const SAMPLE_EMAIL = 'mai.tran@example.com';
const REFUSAL = 'We could not add that address. Try again in a moment.';

const FEATURES = [
  {title: 'Made to last', text: 'Brass, oak and canvas that get better with use.'},
  {title: 'Sent in two days', text: 'Packed in paper, with no plastic in the box.'},
  {title: 'Thirty days to decide', text: 'Send it back unused and we refund it in full.'},
];

// Demo only: replace with your own call.
async function joinSampleList(email: string) {
  await new Promise(done => setTimeout(done, 900));
  if (email.endsWith('@example.org')) throw new Error(REFUSAL);
}

/** A drawn stand-in for a photo, so that the page needs no image files. */
function Scene() {
  const color = (name: string) => `var(--color-data-categorical-${name}, #0171E3)`;
  const paper = 'var(--color-background-surface, #fff)';
  const [lamp, mug, rope] = [color('orange'), color('blue'), color('green')];
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A coil of rope, a deck lamp and an enamel mug on a shelf"
      style={{display: 'block'}}>
      <rect width="160" height="90" fill={mug} opacity="0.12" />
      {/* The shelf and its two brackets. */}
      <g fill={color('orange')}>
        <rect x="10" y="72" width="140" height="4" rx="1.5" />
        <path d="M26 76h3v9zM134 76h-3v9z" opacity="0.6" />
      </g>
      <g transform="translate(12 30) scale(0.55)" fill="none" stroke={rope} strokeLinecap="round">
        {[30, 22, 14].map(rx => (
          <g key={rx}>
            <ellipse cx="48" cy="50" rx={rx} ry={rx * 0.82} strokeWidth="7" />
            <ellipse cx="48" cy="50" rx={rx} ry={rx * 0.82} strokeWidth="7" stroke={paper} opacity="0.35" strokeDasharray="1.5 5" />
          </g>
        ))}
      </g>
      <g transform="translate(37.5 5.7) scale(0.85)" fill={lamp}>
        <circle cx="50" cy="17" r="7" fill="none" stroke={lamp} strokeWidth="3" />
        <path d="M32 33l8-10h20l8 10z" />
        <rect x="36" y="35" width="28" height="30" opacity="0.22" />
        <path d="M50 42c8 9 6 17 0 17s-8-8 0-17z" />
        <g stroke={lamp} strokeWidth="2.5">
          <path d="M37 34v32M63 34v32M36 50h6M58 50h6" />
        </g>
        <path d="M31 66h38l4 12H27z" />
      </g>
      <g transform="translate(92 23.6) scale(0.62)" fill={mug}>
        <path d="M28 36h38v32q0 10-10 10H38q-10 0-10-10z" />
        <path d="M66 44h4q11 0 11 11t-11 11h-4v-6h4q5 0 5-5t-5-5h-4z" />
        <ellipse cx="47" cy="36" rx="19" ry="4" fill={paper} stroke={mug} strokeWidth="2.5" />
        <path d="M40 28q-5-6 0-12M54 28q-5-6 0-12" fill="none" stroke={mug} strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// Holds the form while the address is being sent, so that the thanks names what
// was sent. Without the frame a fieldset draws.
const HELD: CSSProperties = {border: 0, margin: 0, padding: 0, minWidth: 0};

const isEmail = (text: string) => /^[^@\s]+@[^@\s]+$/.test(text);

function LandingContent({initialState = 'normal', onStateChange, join = joinSampleList}: LandingPageProps) {
  const [email, setEmail] = useState(
    initialState === 'sending' || initialState === 'error' || initialState === 'done' ? SAMPLE_EMAIL : '',
  );
  const [isMissing, setMissing] = useState(initialState === 'missing');
  const [send, setSend] = useState<'idle' | 'sending' | 'done'>(
    initialState === 'sending' || initialState === 'done' ? initialState : 'idle',
  );
  const [refusal, setRefusal] = useState(initialState === 'error' ? REFUSAL : '');
  const form = useRef<HTMLFormElement>(null);
  const again = useRef<HTMLDivElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();
  const state: LandingPageState =
    send !== 'idle' ? send : isMissing ? 'missing' : refusal ? 'error' : 'normal';

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  const reported = useRef(state);
  useEffect(() => {
    if (state === reported.current) return;
    reported.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  const field = () => form.current?.querySelector('input');

  // The button that had the focus is gone when the form and the thanks replace
  // each other, so the focus moves to what took its place.
  const before = useRef(send);
  useEffect(() => {
    const was = before.current;
    before.current = send;
    if (was === send || (document.activeElement && document.activeElement !== document.body)) return;
    if (send === 'done') again.current?.querySelector('button')?.focus();
    else if (was === 'done' || refusal) field()?.focus();
  }, [send, refusal]);

  async function submit() {
    setRefusal('');
    if (!isEmail(email)) {
      setMissing(true);
      field()?.focus();
      return;
    }
    setSend('sending');
    try {
      await join(email);
      if (!isOnPage.current) return;
      setSend('done');
      // Demo only: take out the second sentence once your call sends.
      announce('You are on the list. This is a demo, so nothing was sent.');
    } catch (error) {
      if (!isOnPage.current) return;
      setSend('idle');
      setRefusal(error instanceof Error && error.message ? error.message : REFUSAL);
    }
  }

  return (
    <Layout
      height="auto"
      contentWidth={1100}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          <VStack gap={10} hAlign="stretch">
            <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
              {/* A long name wraps instead of pushing the button off the side. */}
              <Text weight="bold" style={{minWidth: 0, overflowWrap: 'anywhere'}}>
                Harbour Supplies
              </Text>
              {send !== 'done' && (
                <Button
                  label="Join the list"
                  variant="ghost"
                  isDisabled={send === 'sending'}
                  onClick={() => {
                    field()?.focus();
                    field()?.scrollIntoView({block: 'center'});
                  }}
                />
              )}
            </HStack>
            <VStack gap={5} hAlign="center">
              <Heading level={1} type="display-2" justify="center" textWrap="balance">
                Good things for days by the water
              </Heading>
              <Text color="secondary" justify="center" textWrap="balance">
                Lamps, mugs and rope that earn their place aboard. Join the list to hear when the spring
                range arrives.
              </Text>
              <div style={{width: '100%', maxWidth: 460}}>
                {send === 'done' ? (
                  <VStack gap={3} hAlign="center">
                    <Banner
                      status="success"
                      title={`Thank you. We will write to ${email}.`}
                      // Demo only: take this out once your call sends.
                      description="This is a demo, so nothing was sent and nothing will arrive."
                    />
                    <div ref={again}>
                      <Button
                        label="Use another address"
                        onClick={() => {
                          setEmail('');
                          setSend('idle');
                        }}
                      />
                    </div>
                  </VStack>
                ) : (
                  <form
                    ref={form}
                    noValidate
                    onSubmit={event => {
                      event.preventDefault();
                      if (send === 'idle') void submit();
                    }}>
                    <VStack gap={3} hAlign="stretch">
                      {refusal && <Banner role="alert" status="error" title={refusal} />}
                      <fieldset disabled={send === 'sending'} style={HELD}>
                        <TextInput
                          label="Email"
                          type="email"
                          autoComplete="email"
                          placeholder="name@example.com"
                          value={email}
                          onChange={next => {
                            setEmail(next);
                            setMissing(false);
                            setRefusal('');
                          }}
                          status={
                            isMissing
                              ? {type: 'error', message: 'Enter an email address, like name@example.com.'}
                              : undefined
                          }
                        />
                      </fieldset>
                      <Button
                        type="submit"
                        variant="primary"
                        label="Join the list"
                        isLoading={send === 'sending'}
                      />
                    </VStack>
                  </form>
                )}
              </div>
            </VStack>
            <Card padding={0}>
              <AspectRatio ratio={16 / 9}>
                <Scene />
              </AspectRatio>
            </Card>
            <Grid columns={{minWidth: 240, max: 3, repeat: 'fit'}} gap={4}>
              {FEATURES.map(feature => (
                <VStack key={feature.title} gap={1}>
                  <Heading level={2}>{feature.title}</Heading>
                  <Text color="secondary">{feature.text}</Text>
                </VStack>
              ))}
            </Grid>
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function LandingPage(props: LandingPageProps) {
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
            overflowWrap: 'anywhere',
            minHeight: '100dvh',
          } as CSSProperties
        }>
          <LandingContent {...props} />
      </div>
    </Theme>
  );
}
