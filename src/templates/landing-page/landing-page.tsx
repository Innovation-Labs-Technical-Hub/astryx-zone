/*
 * Landing page, based on the "centered-hero" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To make it yours, change these: joinSampleList (or pass the join prop), the
 * name "Harbour Supplies", the headline and the text under it, FEATURES, the
 * picture (Scene draws it: use an img there) and SAMPLE_EMAIL, which only fills
 * the field when the page is opened in another state than Normal. The sample
 * call sends nothing and refuses addresses at "example.org".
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
  return (
    <svg
      viewBox="0 0 160 90"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A sailing boat on calm water under a low sun"
      style={{display: 'block'}}>
      <rect width="160" height="90" fill={color('blue')} opacity="0.14" />
      <circle cx="122" cy="26" r="12" fill={color('orange')} />
      <rect y="62" width="160" height="28" fill={color('blue')} opacity="0.55" />
      <path d="M70 16v44H40z" fill={color('red')} />
      <path d="M74 24l24 36H74z" fill={color('teal')} />
      <path d="M36 62h68l-10 11H48z" fill={color('purple')} />
    </svg>
  );
}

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

  async function submit() {
    setRefusal('');
    if (!isEmail(email.trim())) {
      setMissing(true);
      field()?.focus();
      return;
    }
    setSend('sending');
    try {
      await join(email.trim());
      if (!isOnPage.current) return;
      setSend('done');
      announce('You are on the list');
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
            <HStack hAlign="between" vAlign="center">
              <Text weight="bold">Harbour Supplies</Text>
              <Button
                label="Join the list"
                variant="ghost"
                onClick={() => {
                  field()?.focus();
                  field()?.scrollIntoView({block: 'center'});
                }}
              />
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
                    <Banner status="success" title={`Thank you. We will write to ${email.trim()}.`} />
                    <Button
                      label="Use another address"
                      onClick={() => {
                        setEmail('');
                        setSend('idle');
                      }}
                    />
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
      <LandingContent {...props} />
    </Theme>
  );
}
