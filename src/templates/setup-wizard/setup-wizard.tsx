/*
 * Setup wizard, based on the "form-wizard" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. A new Vite project imports the styles of its demo
 * page (index.css) in main.tsx, so remove that import.
 *
 * To make it yours, change these: createSampleWorkspace (or pass the
 * createWorkspace prop), the address prefix "example.com/" (URL_PREFIX), the
 * REGIONS, ROLES and PLANS lists and their prices, and SAMPLE, which fills the
 * form only when the page opens in the state Creating, Error or Done. The sample
 * call creates nothing and refuses the workspace URL "taken".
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
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {useAnnounce, useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Selector} from '@astryxdesign/core/Selector';
import {Step, Stepper} from '@astryxdesign/core/Stepper';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type SetupWizardState = 'normal' | 'missing' | 'creating' | 'error' | 'done';

export interface Workspace {
  name: string;
  url: string;
  region: string;
  invites: string[];
  role: string;
  plan: string;
}

export interface SetupWizardProps {
  /** Opens the page in this state. Leave it out to start with an empty form. */
  initialState?: SetupWizardState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: SetupWizardState) => void;
  /** Creates the workspace. Reject with a message to show why it was refused. */
  createWorkspace?: (workspace: Workspace) => Promise<void>;
}

const URL_PREFIX = 'example.com/';
const STEPS = ['Workspace', 'Team', 'Plan', 'Review'];
const REGIONS = [
  {value: 'us', label: 'United States'},
  {value: 'eu', label: 'Europe'},
  {value: 'ap', label: 'Asia Pacific'},
];
const ROLES = [
  {value: 'admin', label: 'Admin', description: 'Manages members, billing and settings.'},
  {value: 'member', label: 'Member', description: 'Creates and edits projects.'},
  {value: 'guest', label: 'Guest', description: 'Views and comments where added.'},
];
const PLANS = [
  {value: 'free', label: 'Free', description: '$0. Up to 3 people.', seats: 3},
  {value: 'team', label: 'Team', description: '$8 per person each month. Up to 25 people.', seats: 25},
  {value: 'business', label: 'Business', description: '$16 per person each month. Up to 200 people.', seats: 200},
];

const EMPTY: Workspace = {name: '', url: '', region: 'us', invites: [], role: 'member', plan: 'team'};
const SAMPLE: Workspace = {
  name: 'Harbour Supplies',
  url: 'harbour-supplies',
  region: 'eu',
  invites: ['sam@example.com', 'ines@example.com'],
  role: 'member',
  plan: 'team',
};
const REFUSAL = 'That workspace URL is taken. Choose another one.';

// Demo only: replace with your own call.
async function createSampleWorkspace(workspace: Workspace) {
  await new Promise(done => setTimeout(done, 1200));
  if (workspace.url === 'taken') throw new Error(REFUSAL);
}

// Each address once, however often and in whatever case it is typed.
const addresses = (text: string) =>
  text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .filter((a, i, all) => all.findIndex(b => b.toLowerCase() === a.toLowerCase()) === i);

// Holds every control of the form while it is being sent, so that what is shown
// afterwards is what was sent. Without the frame a fieldset draws.
const HELD: CSSProperties = {border: 0, margin: 0, padding: 0, minWidth: 0};

type Field = 'name' | 'url' | 'invites' | 'plan' | 'terms';

/** What stops each step, as a message per field. */
function problems(step: number, form: Workspace, invites: string, agreed: boolean) {
  const found: Partial<Record<Field, string>> = {};
  if (step === 0) {
    if (!form.name.trim()) found.name = 'Enter a name for the workspace.';
    if (!form.url) found.url = 'Enter the address of the workspace.';
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.url))
      found.url = 'Use small letters, numbers and single hyphens.';
  }
  if (step === 1) {
    const bad = addresses(invites).filter(a => !/^[^@]+@[^@]+$/.test(a));
    if (bad.length) found.invites = `Not an email address: ${bad.join(', ')}`;
  }
  if (step === 2) {
    const plan = PLANS.find(p => p.value === form.plan)!;
    const people = addresses(invites).length + 1;
    if (people > plan.seats) {
      const isLargest = PLANS.every(p => p.seats <= plan.seats);
      found.plan = `${plan.label} holds ${plan.seats} people and you have ${people}. ${
        isLargest ? 'Invite fewer people.' : 'Choose a larger plan.'
      }`;
    }
  }
  if (step === 3 && !agreed) found.terms = 'Accept the terms to create the workspace.';
  return found;
}

const status = (message?: string) => (message ? {type: 'error' as const, message} : undefined);

function WizardPage({
  initialState = 'normal',
  onStateChange,
  createWorkspace = createSampleWorkspace,
}: SetupWizardProps) {
  const isFilled = initialState === 'creating' || initialState === 'error' || initialState === 'done';
  const [form, setForm] = useState<Workspace>(isFilled ? SAMPLE : EMPTY);
  const [invites, setInvites] = useState(isFilled ? SAMPLE.invites.join(', ') : '');
  const [agreed, setAgreed] = useState(isFilled);
  const [step, setStep] = useState(isFilled ? 3 : 0);
  // The step whose problems are shown, if any.
  const [checked, setChecked] = useState<number | null>(initialState === 'missing' ? 0 : null);
  const [send, setSend] = useState<'idle' | 'creating' | 'done'>(
    initialState === 'creating' || initialState === 'done' ? initialState : 'idle',
  );
  const [refusal, setRefusal] = useState(initialState === 'error' ? REFUSAL : '');
  const heading = useRef<HTMLHeadingElement>(null);
  const formElement = useRef<HTMLFormElement>(null);
  const isOnPage = useRef(true);
  const announce = useAnnounce();
  const isPhone = useMediaQuery('(max-width: 639px)');

  const found = checked === step ? problems(step, form, invites, agreed) : {};
  const state: SetupWizardState =
    send !== 'idle' ? send : refusal ? 'error' : Object.keys(found).length ? 'missing' : 'normal';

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

  // Focus goes to a new step's heading, but never when the page opens.
  const shownStep = useRef({step, send});
  useEffect(() => {
    if (shownStep.current.step === step && shownStep.current.send === send) return;
    shownStep.current = {step, send};
    heading.current?.focus();
  }, [step, send]);

  const set = (change: Partial<Workspace>) => {
    setForm(current => ({...current, ...change}));
    setRefusal('');
  };

  function go(next: number) {
    setStep(next);
    setChecked(null);
    setRefusal('');
  }

  async function submit() {
    const now = problems(step, form, invites, agreed);
    if (Object.keys(now).length) {
      setChecked(step);
      announce(Object.values(now).join(' '));
      requestAnimationFrame(() =>
        formElement.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    if (step < 3) {
      go(step + 1);
      return;
    }
    setRefusal('');
    setSend('creating');
    try {
      await createWorkspace({...form, name: form.name.trim(), invites: addresses(invites)});
      if (isOnPage.current) setSend('done');
    } catch (error) {
      if (!isOnPage.current) return;
      setSend('idle');
      setRefusal(error instanceof Error && error.message ? error.message : 'The workspace was not created. Try again.');
    }
  }

  const invited = addresses(invites);
  const plan = PLANS.find(p => p.value === form.plan)!;

  return (
    <Layout
      height="auto"
      contentWidth={720}
      content={
        <LayoutContent role="main" padding={6} isScrollable={false}>
          {send === 'done' ? (
            <VStack gap={4} hAlign="start">
              <Heading level={1} ref={heading} tabIndex={-1} style={{overflowWrap: 'anywhere'}}>
                {form.name} is ready
              </Heading>
              <Text style={{overflowWrap: 'anywhere', minWidth: 0}}>
                Its address is {URL_PREFIX}
                {form.url}.{' '}
                {invited.length
                  ? `${invited.length} ${invited.length === 1 ? 'person' : 'people'} to invite.`
                  : 'Nobody has been invited yet.'}
              </Text>
              <Button
                label="Set up another workspace"
                onClick={() => {
                  setForm(EMPTY);
                  setInvites('');
                  setAgreed(false);
                  setSend('idle');
                  go(0);
                }}
              />
            </VStack>
          ) : (
            <form
              ref={formElement}
              noValidate
              onSubmit={event => {
                event.preventDefault();
                if (send === 'idle') void submit();
              }}>
              <VStack gap={5} hAlign="stretch">
                <Heading level={1}>Set up your workspace</Heading>
                {isPhone ? (
                  <Text color="secondary">
                    Step {step + 1} of {STEPS.length}: {STEPS[step]}
                  </Text>
                ) : (
                  <Stepper
                    label="Setup steps"
                    activeStep={step}
                    onStepClick={index => {
                      if (index < step && send === 'idle') go(index);
                    }}>
                    {STEPS.map((label, index) => (
                      <Step key={label} step={index} label={label} />
                    ))}
                  </Stepper>
                )}

                {refusal && (
                  <Banner role="alert" status="error" title="Workspace not created" description={refusal} />
                )}

                <fieldset disabled={send !== 'idle'} style={HELD}>
                  <Card padding={5}>
                    <VStack gap={4} hAlign="stretch">
                      <Heading level={2} ref={heading} tabIndex={-1}>
                        {['Name your workspace', 'Invite your team', 'Choose a plan', 'Check and create'][step]}
                      </Heading>
                      {step === 0 && (
                        <>
                          <TextInput
                            label="Workspace name"
                            value={form.name}
                            onChange={name => set({name})}
                            status={status(found.name)}
                          />
                          <TextInput
                            label="Workspace URL"
                            description={`Your address will be ${URL_PREFIX}${form.url || 'your-name'}`}
                            value={form.url}
                            onChange={url => set({url})}
                            status={status(found.url)}
                          />
                          <Selector
                            label="Data region"
                            options={REGIONS}
                            value={form.region}
                            onChange={region => set({region})}
                          />
                        </>
                      )}
                      {step === 1 && (
                        <>
                          <TextArea
                            label="Email addresses"
                            description="Separate them with commas or new lines. You can leave this empty."
                            rows={3}
                            value={invites}
                            onChange={setInvites}
                            status={status(found.invites)}
                          />
                          <RadioList label="Their role" value={form.role} onChange={role => set({role})}>
                            {ROLES.map(r => (
                              <RadioListItem key={r.value} value={r.value} label={r.label} description={r.description} />
                            ))}
                          </RadioList>
                        </>
                      )}
                      {step === 2 && (
                        <>
                          <RadioList label="Plan" value={form.plan} onChange={value => set({plan: value})}>
                            {PLANS.map(p => (
                              <RadioListItem key={p.value} value={p.value} label={p.label} description={p.description} />
                            ))}
                          </RadioList>
                          {found.plan && <Banner role="alert" status="error" title={found.plan} />}
                        </>
                      )}
                      {step === 3 && (
                        <>
                          <MetadataList>
                            <MetadataListItem label="Name">{form.name}</MetadataListItem>
                            <MetadataListItem label="Address">
                              {URL_PREFIX}
                              {form.url}
                            </MetadataListItem>
                            <MetadataListItem label="Region">
                              {REGIONS.find(r => r.value === form.region)!.label}
                            </MetadataListItem>
                            <MetadataListItem label="Invitations">
                              {invited.length
                                ? `${invited.join(', ')} as ${ROLES.find(r => r.value === form.role)!.label}`
                                : 'None'}
                            </MetadataListItem>
                            <MetadataListItem label="Plan">
                              {plan.label}. {plan.description}
                            </MetadataListItem>
                          </MetadataList>
                          <CheckboxInput
                            label="I accept the terms of service"
                            value={agreed}
                            onChange={next => {
                              setAgreed(next);
                              setRefusal('');
                            }}
                            status={status(found.terms)}
                          />
                        </>
                      )}
                    </VStack>
                  </Card>
                </fieldset>

                <HStack hAlign="between" gap={3}>
                  <Button label="Back" isDisabled={step === 0 || send !== 'idle'} onClick={() => go(step - 1)} />
                  <Button
                    type="submit"
                    variant="primary"
                    label={step === 3 ? 'Create workspace' : 'Next'}
                    isLoading={send === 'creating'}
                  />
                </HStack>
              </VStack>
            </form>
          )}
        </LayoutContent>
      }
    />
  );
}

export default function SetupWizard(props: SetupWizardProps) {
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
          <WizardPage {...props} />
      </div>
    </Theme>
  );
}
