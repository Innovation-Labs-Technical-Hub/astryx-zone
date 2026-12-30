/*
 * Sign in, based on the "login-card" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. It expects no other global styles: a new Vite
 * project imports the styles of its demo page (index.css) in main.tsx, so
 * remove that import. If it stays, the page still works, but in light and in
 * dark mode: the title is in another font with space below it, most text is
 * centred, letter spacing changes slightly and a thin line runs down each side.
 * In a window wider than 1024px all text is also larger. Wider than 1126px,
 * strips show outside the lines, white in light mode and near black in dark.
 *
 * To connect your own, change these: signInWithSample (or pass the signIn
 * prop), and FAILURE (shown when the call rejects or throws). The sample call
 * signs nobody in: it refuses the password "wrong" and accepts any other.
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

import {useEffect, useRef, useState, type FormEvent} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {useToast} from '@astryxdesign/core/Toast';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type SignInState = 'normal' | 'submitting' | 'empty-password' | 'refused';

export interface SignInProps {
  /** Opens the page in this state. Leave it out to start with an empty form. */
  initialState?: SignInState;
  /** Called when using the form changes its state. */
  onStateChange?: (state: SignInState) => void;
  /**
   * Signs in. Resolve with true when the sign-in is accepted and false when it
   * is refused. Reject when there is no answer.
   */
  signIn?: (email: string, password: string) => Promise<boolean>;
}

const SAMPLE_EMAIL = 'mai.tran@example.com';
const FAILURE = {title: 'Could not sign in', description: 'Check your connection, then try again.'};

// Demo only: replace with your own call. It refuses the password "wrong" and
// accepts any other.
async function signInWithSample(_email: string, password: string) {
  await new Promise(done => setTimeout(done, 1500));
  return password !== 'wrong';
}

function SignInCard({
  initialState = 'normal',
  onStateChange,
  signIn = signInWithSample,
}: SignInProps) {
  const [state, setState] = useState<SignInState>(initialState);
  const [email, setEmail] = useState(initialState === 'normal' ? '' : SAMPLE_EMAIL);
  const [password, setPassword] = useState(
    initialState === 'submitting' ? 'example-password' : '',
  );
  const [isEmailMissing, setEmailMissing] = useState(false);
  // The number of the attempt whose failure is shown, or 0.
  const [failure, setFailure] = useState(0);
  const attempts = useRef(0);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const isOnPage = useRef(true);
  const showToast = useToast();
  const isSubmitting = state === 'submitting';

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  function changeState(next: SignInState) {
    setState(next);
    onStateChange?.(next);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFailure(0);
    // An email field drops surrounding spaces itself.
    const noEmail = email === '';
    setEmailMissing(noEmail);
    if (noEmail || password === '') {
      changeState(password === '' ? 'empty-password' : 'normal');
      (noEmail ? emailRef : passwordRef).current?.focus();
      return;
    }
    changeState('submitting');
    const attempt = ++attempts.current;
    let isAccepted: boolean;
    try {
      isAccepted = await signIn(email, password);
    } catch {
      if (!isOnPage.current) return;
      setFailure(attempt);
      changeState('normal');
      return;
    }
    if (!isOnPage.current) return;
    if (isAccepted) {
      changeState('normal');
      // Go to your first page here.
      showToast({
        body: 'Signed in. This is a demo, so nothing happens next.',
        autoHideDuration: 5000,
      });
      return;
    }
    setPassword('');
    changeState('refused');
    passwordRef.current?.focus();
  }

  return (
    <Center
      role="main"
      axis="both"
      padding={6}
      width="100%"
      minHeight="100dvh"
      style={{backgroundColor: 'var(--color-background-body)'}}>
      <Card padding={8} width="100%" maxWidth={400}>
        <VStack gap={4} hAlign="stretch">
          <VStack gap={1} hAlign="center">
            <Heading
              level={2}
              accessibilityLevel={1}
              style={{color: 'var(--color-text-primary)'}}>
              Sign in
            </Heading>
            <Text color="secondary">Use your Harbour Supplies account</Text>
          </VStack>
          <form noValidate onSubmit={handleSubmit}>
            <VStack gap={4} hAlign="stretch">
              {state === 'refused' && (
                <Banner
                  role="alert"
                  status="error"
                  title="Sign-in failed"
                  description="The email or password is wrong. Check both and try again."
                />
              )}
              {/* A new one for each failed attempt, so that it is read again,
                  also when the call threw at once and the last one never left. */}
              {failure > 0 && <Banner key={failure} role="alert" status="error" {...FAILURE} />}
              <FormLayout>
                <TextInput
                  ref={emailRef}
                  label="Email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@company.com"
                  size="lg"
                  value={email}
                  onChange={value => {
                    setEmail(value);
                    setEmailMissing(false);
                  }}
                  isReadOnly={isSubmitting}
                  status={
                    isEmailMissing
                      ? {type: 'error', message: 'Enter your email.'}
                      : undefined
                  }
                />
                <TextInput
                  ref={passwordRef}
                  label="Password"
                  type="password"
                  autoComplete="current-password"
                  size="lg"
                  value={password}
                  onChange={value => {
                    setPassword(value);
                    if (state === 'empty-password') changeState('normal');
                  }}
                  isReadOnly={isSubmitting}
                  status={
                    state === 'empty-password'
                      ? {type: 'error', message: 'Enter your password.'}
                      : undefined
                  }
                />
              </FormLayout>
              <VStack hAlign="end">
                <Link href="#" type="supporting" color="secondary">
                  Forgot password?
                </Link>
              </VStack>
              <Button
                type="submit"
                label="Sign in"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={isSubmitting}
              />
            </VStack>
          </form>
        </VStack>
      </Card>
    </Center>
  );
}

export default function SignIn(props: SignInProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <LayerProvider>
        <SignInCard {...props} />
      </LayerProvider>
    </Theme>
  );
}
