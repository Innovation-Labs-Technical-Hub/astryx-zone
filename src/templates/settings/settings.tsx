/*
 * Settings, based on the "settings" page template of Astryx 0.7.34
 * (https://github.com/meta/astryx), used under the license below.
 *
 * Use it as the whole page. It expects no other global styles: a new Vite
 * project imports the styles of its demo page (index.css) in main.tsx, so
 * remove that import. If it stays, the page still works, but in light and in
 * dark mode: the title is in another font, much larger and with other letter
 * spacing, and a thin line runs down each side. In a window wider than 1024px
 * all text is also larger. Wider than 1126px, strips show outside the lines,
 * white in light mode and near black in dark.
 *
 * Everything shown is invented, and the page opens on it: only "Try again"
 * after a failed load calls loadSampleSettings (or the loadSettings prop).
 * To use your own:
 * - loadSampleSettings: return the settings of the signed-in account.
 * - saveSampleSettings: send the change, and throw when it was not saved. It
 *   is not called when there is nothing to change. Replacing it also removes
 *   the demo rule, under which every save fails while the Name
 *   field says "fail".
 * - ZONES: the time zones to choose from.
 * - SWITCHES: the notifications. Their names are also fields of Settings and
 *   of SAMPLE_SETTINGS.
 * - LOAD ON OPEN: uncomment the line under it, further down.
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

import {useEffect, useId, useRef, useState, type CSSProperties, type FormEvent} from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {LayerProvider} from '@astryxdesign/core/Layer';
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Switch} from '@astryxdesign/core/Switch';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Theme} from '@astryxdesign/core/theme';
import {useToast} from '@astryxdesign/core/Toast';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export type SettingsState = 'normal' | 'loading' | 'error';

export interface Settings {
  name: string;
  email: string;
  zone: string;
  orders: boolean;
  summary: boolean;
  stock: boolean;
}

export interface SettingsProps {
  /** Opens the page in this state. Leave it out to start with the sample. */
  initialState?: SettingsState;
  /** Called when using the page changes its state. */
  onStateChange?: (state: SettingsState) => void;
  /**
   * Called by "Try again" after a failed load, not when the page opens (see
   * LOAD ON OPEN below). Reject when the settings cannot be loaded.
   */
  loadSettings?: () => Promise<Settings>;
  /**
   * Called with what is to change, never with nothing, and with everything as
   * the page shows it.
   * Reject when it was not saved.
   */
  saveSettings?: (change: Partial<Settings>, onScreen: Settings) => Promise<void>;
}

// Invented sample data.
const SAMPLE_SETTINGS: Settings = {
  name: 'Mai Tran',
  email: 'mai.tran@example.com',
  zone: 'Bangkok (UTC+7)',
  orders: true,
  summary: false,
  stock: true,
};

const ZONES = [
  'Bangkok (UTC+7)',
  'Berlin (UTC+1)',
  'Lagos (UTC+1)',
  'London (UTC+0)',
  'New York (UTC-5)',
  'Tokyo (UTC+9)',
];

const SWITCHES = [
  {key: 'orders', label: 'New orders', description: 'Email me when a customer places an order.'},
  {
    key: 'summary',
    label: 'Weekly summary',
    description: 'Email me every Monday with last week in numbers.',
  },
  {key: 'stock', label: 'Low stock', description: 'Email me when a product is about to run out.'},
] as const;

// Demo only: replace with your own call.
async function loadSampleSettings(): Promise<Settings> {
  await new Promise(done => setTimeout(done, 1200));
  return SAMPLE_SETTINGS;
}

// Demo only: replace with your own call. Throw when the change was not saved.
async function saveSampleSettings(_change: Partial<Settings>, onScreen: Settings): Promise<void> {
  await new Promise(done => setTimeout(done, 1200));
  if (onScreen.name.trim() === 'fail') throw new Error('Not saved');
}

const PROFILE_KEYS = ['name', 'email', 'zone'] as const;
const isProfileKey = (key: keyof Settings) => (PROFILE_KEYS as readonly string[]).includes(key);

// One @ with something on both sides of it, and no spaces.
const EMAIL = /^[^\s@]+@[^\s@]+$/;

function pick(from: Settings, keys: (keyof Settings)[]): Partial<Settings> {
  return Object.fromEntries(keys.map(key => [key, from[key]]));
}

function SettingsForm({
  initialState = 'normal',
  onStateChange,
  loadSettings = loadSampleSettings,
  saveSettings = saveSampleSettings,
}: SettingsProps) {
  const [state, setState] = useState<SettingsState>(initialState);
  const [tab, setTab] = useState('profile');
  const [draft, setDraft] = useState(SAMPLE_SETTINGS);
  const [saved, setSaved] = useState(SAMPLE_SETTINGS);
  const [saving, setSaving] = useState<(keyof Settings)[]>([]);
  const [attempted, setAttempted] = useState<(keyof Settings)[]>([]);
  const [errors, setErrors] = useState<{name?: string; email?: string}>({});
  const [rejections, setRejections] = useState(0);
  const [retried, setRetried] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const dismissSaved = useRef<() => void>(null);
  const isOnPage = useRef(true);
  const id = useId();
  const announce = useAnnounce();
  const showToast = useToast();

  // A change that failed stops counting once the saved value is back.
  const failed = attempted.filter(key => draft[key] !== saved[key]);
  const hasProfileFailed = failed.some(isProfileKey);
  const failedTabs = [
    hasProfileFailed && 'Profile',
    failed.some(key => !isProfileKey(key)) && 'Notifications',
  ]
    .filter(Boolean)
    .join(' and ');
  const isRetrying = failed.some(key => saving.includes(key));
  const isProfileBusy = saving.some(isProfileKey);
  const isProfileChanged = PROFILE_KEYS.some(key => draft[key] !== saved[key]);

  useEffect(() => {
    isOnPage.current = true;
    return () => {
      isOnPage.current = false;
    };
  }, []);

  // LOAD ON OPEN: the page opens on the sample settings. To open with the
  // result of loadSampleSettings (your own call) instead, uncomment the next
  // line.
  // useEffect(() => void reload(), []);

  // Reports changes only, never the state the page opened in.
  const reportedState = useRef(state);
  useEffect(() => {
    if (state === reportedState.current) return;
    reportedState.current = state;
    onStateChange?.(state);
  }, [state, onStateChange]);

  // After a refused save, once the Profile tab shows.
  useEffect(() => {
    if (rejections) (errors.name ? nameRef : emailRef).current?.focus();
    // Only a new refusal moves the focus, not a later change of the messages.
  }, [rejections]);

  // The "Try again" that was pressed is gone with its message.
  useEffect(() => {
    if (retried && !failed.length && document.activeElement === document.body) {
      headingRef.current?.focus();
    }
  }, [retried]);

  async function reload() {
    setState('loading');
    try {
      const loaded = await loadSettings();
      if (!isOnPage.current) return;
      setDraft(loaded);
      setSaved(loaded);
      setState('normal');
      announce('Settings loaded');
    } catch {
      if (isOnPage.current) setState('error');
    }
  }

  function retryLoad() {
    // The button that was pressed is about to go.
    headingRef.current?.focus();
    announce('Loading settings');
    void reload();
  }

  function edit<Key extends keyof Settings>(key: Key, value: Settings[Key]) {
    setDraft(now => ({...now, [key]: value}));
    setErrors(now => ({...now, [key]: undefined}));
    if (value === saved[key]) setAttempted(now => now.filter(other => other !== key));
  }

  function showSaved() {
    dismissSaved.current = showToast({body: 'Settings saved', uniqueID: 'settings-saved'});
  }

  /** Answers a "Save" or "Try again" that found nothing to send. */
  function answerUnchanged(onScreen: Settings) {
    if (attempted.some(key => onScreen[key] !== saved[key])) {
      // A switch that failed earlier is still not saved.
      dismissSaved.current?.();
      announce('Changes still not saved', 'assertive');
    } else if (!saving.length) {
      // With a save still running, its own result will speak.
      showSaved();
    }
  }

  /** Resolves with whether the change was saved. */
  async function save(change: Partial<Settings>, onScreen: Settings) {
    const keys = Object.keys(change) as (keyof Settings)[];
    setSaving(now => [...now, ...keys]);
    let isSaved = false;
    try {
      await saveSettings(change, onScreen);
      isSaved = true;
    } catch {
      // Shown below.
    }
    if (!isOnPage.current) return isSaved;
    setSaving(now => now.filter(key => !keys.includes(key)));
    if (isSaved) {
      setSaved(now => ({...now, ...change}));
      setAttempted(now => now.filter(key => !keys.includes(key)));
      showSaved();
    } else {
      setAttempted(now => [...new Set([...now, ...keys])]);
      // An earlier "saved" message would seem to speak of this change.
      dismissSaved.current?.();
    }
    return isSaved;
  }

  /** The settings to send, without stray spaces, or null when refused. */
  function checkProfile(): Settings | null {
    const checked = {...draft, name: draft.name.trim(), email: draft.email.trim()};
    const found = {
      name: checked.name ? undefined : 'Enter your name.',
      email: EMAIL.test(checked.email)
        ? undefined
        : 'Enter an email address, like name@company.com.',
    };
    setErrors(found);
    if (found.name || found.email) {
      dismissSaved.current?.();
      setTab('profile');
      setRejections(count => count + 1);
      return null;
    }
    setDraft(checked);
    setAttempted(now => now.filter(key => checked[key] !== saved[key]));
    return checked;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isProfileBusy) return;
    const checked = checkProfile();
    if (!checked) return;
    const changed = PROFILE_KEYS.filter(key => checked[key] !== saved[key]);
    if (!changed.length) return answerUnchanged(checked);
    const isSaved = await save(pick(checked, changed), checked);
    // The message of an earlier failure stays as it was, so nothing reads it again.
    if (!isSaved && hasProfileFailed && isOnPage.current) {
      announce('Changes still not saved', 'assertive');
    }
  }

  function toggle(key: (typeof SWITCHES)[number]['key'], value: boolean) {
    edit(key, value);
    // A switch put back where it was saved has nothing to send.
    if (value !== saved[key]) void save({[key]: value}, {...draft, [key]: value});
  }

  async function retrySave() {
    let onScreen = draft;
    let keys = failed.filter(key => !isProfileKey(key));
    if (hasProfileFailed) {
      const checked = checkProfile();
      if (!checked) return;
      onScreen = checked;
      keys = [...keys, ...PROFILE_KEYS.filter(key => checked[key] !== saved[key])];
    }
    if (!keys.length) {
      answerUnchanged(onScreen);
      setRetried(count => count + 1);
    } else if (await save(pick(onScreen, keys), onScreen)) setRetried(count => count + 1);
    else if (isOnPage.current) announce('Changes still not saved', 'assertive');
  }

  const panel = (name: 'profile' | 'notifications', label: string) => ({
    id: `${id}-${name}`,
    role: 'tabpanel',
    'aria-label': label,
    hidden: tab !== name,
    'aria-busy': state === 'loading' || undefined,
  });

  return (
    <Layout
      height="auto"
      contentWidth={640}
      header={
        <LayoutHeader hasDivider>
          <Heading level={1} ref={headingRef} tabIndex={-1}>
            Settings
          </Heading>
        </LayoutHeader>
      }
      content={
        <LayoutContent role="main">
          <VStack gap={6} hAlign="stretch">
            {state === 'error' && (
              <Banner
                role="alert"
                status="error"
                title="Settings could not be loaded"
                description="Check your connection, then try again."
                endContent={<Button label="Try again" size="sm" onClick={retryLoad} />}
              />
            )}
            {state === 'normal' && failed.length > 0 && (
              <Banner
                role="alert"
                status="error"
                title="Changes not saved"
                description={`Your changes in ${failedTabs} are still here. Check your connection, then try again.`}
                endContent={
                  <Button label="Try again" size="sm" isLoading={isRetrying} onClick={retrySave} />
                }
              />
            )}

            {state !== 'error' && (
              <VStack gap={6} hAlign="stretch">
                <TabList
                  role="tablist"
                  aria-label="Settings"
                  value={tab}
                  onChange={setTab}
                  hasDivider>
                  <Tab value="profile" label="Profile" panelId={`${id}-profile`} />
                  <Tab value="notifications" label="Notifications" panelId={`${id}-notifications`} />
                </TabList>

                <div {...panel('profile', 'Profile')}>
                  {state === 'loading' ? (
                    <VStack gap={4} hAlign="stretch">
                      {['Name', 'Email', 'Time zone'].map((label, index) => (
                        <VStack key={label} gap={1} hAlign="stretch">
                          <Text type="label" color="secondary">
                            {label}
                          </Text>
                          <Skeleton height={36} index={index} />
                        </VStack>
                      ))}
                    </VStack>
                  ) : (
                    <form noValidate onSubmit={submit}>
                      <VStack gap={4} hAlign="stretch">
                        <TextInput
                          ref={nameRef}
                          label="Name"
                          autoComplete="name"
                          size="lg"
                          value={draft.name}
                          onChange={name => edit('name', name)}
                          isReadOnly={isProfileBusy}
                          status={errors.name ? {type: 'error', message: errors.name} : undefined}
                        />
                        <TextInput
                          ref={emailRef}
                          label="Email"
                          type="email"
                          autoComplete="email"
                          size="lg"
                          value={draft.email}
                          onChange={email => edit('email', email)}
                          isReadOnly={isProfileBusy}
                          status={errors.email ? {type: 'error', message: errors.email} : undefined}
                        />
                        <Selector
                          label="Time zone"
                          size="lg"
                          options={ZONES}
                          value={draft.zone}
                          onChange={zone => edit('zone', zone)}
                          isReadOnly={isProfileBusy}
                        />
                        <HStack gap={3} vAlign="center" wrap="wrap">
                          <Button
                            type="submit"
                            label="Save"
                            variant="primary"
                            size="lg"
                            isLoading={isProfileBusy}
                          />
                          {!isProfileBusy && isProfileChanged && (
                            <Text color="secondary">
                              {hasProfileFailed ? 'Not saved' : 'Unsaved changes'}
                            </Text>
                          )}
                        </HStack>
                      </VStack>
                    </form>
                  )}
                </div>

                <div {...panel('notifications', 'Notifications')}>
                  <VStack gap={5} hAlign="stretch">
                    <Text color="secondary">Changes here are saved right away.</Text>
                    {SWITCHES.map(({key, label, description}, index) =>
                      state === 'loading' ? (
                        <HStack key={key} gap={2} vAlign="start">
                          <Skeleton width={40} height={24} index={index} />
                          <VStack gap={0}>
                            <Text type="label">{label}</Text>
                            <Text type="supporting" color="secondary">
                              {description}
                            </Text>
                          </VStack>
                        </HStack>
                      ) : (
                        <Switch
                          key={key}
                          label={label}
                          description={description}
                          value={draft[key]}
                          onChange={value => toggle(key, value)}
                          isLoading={saving.includes(key)}
                          status={
                            failed.includes(key) && !saving.includes(key)
                              ? {type: 'error', message: 'Not saved'}
                              : undefined
                          }
                        />
                      ),
                    )}
                  </VStack>
                </div>
              </VStack>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

export default function SettingsPage(props: SettingsProps) {
  return (
    <Theme theme={neutralTheme} mode="light">
      <LayerProvider>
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
          <SettingsForm {...props} />
        </div>
      </LayerProvider>
    </Theme>
  );
}
