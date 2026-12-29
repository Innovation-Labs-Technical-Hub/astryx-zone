/// <reference types="node" />
import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {App} from './app';
import {setNarrowScreen} from './test/setup';

const at = (address: string) => {
  window.history.replaceState(null, '', address);
  render(<App />);
  return userEvent.setup();
};
const address = () => window.location.pathname + window.location.search;
const frame = () => screen.getByTitle<HTMLIFrameElement>(/live preview/i);
const fromPreview = (data: unknown) =>
  act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data,
        origin: window.location.origin,
        source: frame().contentWindow,
      }),
    );
  });

/** jsdom has no layout, so each test says which pictures the page comes near. */
const watched = new Map<Element, IntersectionObserverCallback>();
class NearObserver {
  private elements: Element[] = [];
  constructor(private callback: IntersectionObserverCallback) {}
  observe(element: Element) {
    this.elements.push(element);
    watched.set(element, this.callback);
  }
  unobserve() {}
  disconnect() {
    for (const element of this.elements) watched.delete(element);
  }
}
const comeNear = (within: Element, isIntersecting = true) =>
  act(async () => {
    for (const [element, callback] of [...watched]) {
      if (!within.contains(element)) continue;
      callback([{target: element, isIntersecting} as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  });
const pictureAddresses = (within: Element) =>
  [...within.querySelectorAll('iframe')].map(picture => picture.getAttribute('src'));

beforeEach(() => {
  watched.clear();
  vi.stubGlobal('IntersectionObserver', NearObserver);
});

describe('gallery', () => {
  it('runs no picture before the page comes near it, then only those it came near', async () => {
    at('/');
    const near = screen.getByRole('region', {name: 'Sign in'});
    const far = screen.getByRole('region', {name: 'Record list'});
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
    // The links are there to use all the same.
    expect(within(far).getAllByRole('link')).toHaveLength(5);

    await comeNear(near, false);
    expect(pictureAddresses(near)).toEqual([]);

    await comeNear(near);
    expect(pictureAddresses(near)).toHaveLength(4);
    expect(pictureAddresses(far)).toEqual([]);
  });

  it('keeps a running picture when the page moves away from it', async () => {
    at('/');
    const row = screen.getByRole('region', {name: 'Sign in'});
    await comeNear(row);
    const first = row.querySelector('iframe');
    await comeNear(row, false);
    expect(row.querySelector('iframe')).toBe(first);
  });

  it('has a row with name and purpose and one picture per state', () => {
    at('/');
    expect(screen.getByRole('heading', {level: 1, name: 'Templates'})).toBeVisible();
    const row = screen.getByRole('region', {name: 'Sign in'});
    expect(within(row).getByText('For any app with accounts')).toBeVisible();
    const links = within(row).getAllByRole('link');
    expect(links.map(link => [link.getAttribute('aria-label') ?? link.textContent, link.getAttribute('href')])).toEqual([
      ['Sign in, Normal', '/templates/sign-in?state=normal'],
      ['Sign in, Submitting', '/templates/sign-in?state=submitting'],
      ['Sign in, Empty password', '/templates/sign-in?state=empty-password'],
      ['Sign in, Refused', '/templates/sign-in?state=refused'],
    ]);
  });

  it('has a Record list row with a picture for each of its five states', async () => {
    at('/');
    const row = screen.getByRole('region', {name: 'Record list'});
    expect(within(row).getByText('For admin and back-office tools')).toBeVisible();
    const links = within(row).getAllByRole('link');
    expect(links.map(link => [link.getAttribute('aria-label') ?? link.textContent, link.getAttribute('href')])).toEqual([
      ['Record list, Normal', '/templates/record-list?state=normal'],
      ['Record list, Loading', '/templates/record-list?state=loading'],
      ['Record list, Empty', '/templates/record-list?state=empty'],
      ['Record list, No match', '/templates/record-list?state=no-match'],
      ['Record list, Error', '/templates/record-list?state=error'],
    ]);
    await comeNear(row);
    expect(pictureAddresses(row)).toEqual(
      ['normal', 'loading', 'empty', 'no-match', 'error'].map(s => `/preview/record-list?state=${s}`),
    );
  });

  it('draws each picture from the running template, out of reach of keyboard and screen reader', async () => {
    at('/');
    const row = screen.getByRole('region', {name: 'Sign in'});
    await comeNear(row);
    const pictures = [...row.querySelectorAll('iframe')];
    expect(pictures.map(p => p.getAttribute('src'))).toEqual(
      ['normal', 'submitting', 'empty-password', 'refused'].map(s => `/preview/sign-in?state=${s}`),
    );
    for (const picture of pictures) {
      expect(picture).toHaveAttribute('tabindex', '-1');
      expect(picture.closest('[inert]')).toHaveAttribute('aria-hidden', 'true');
    }
  });
});

describe('template page', () => {
  it('runs the chosen state and names the states left out', () => {
    at('/templates/sign-in?state=refused');
    expect(screen.getByRole('heading', {level: 1, name: 'Sign in'})).toBeVisible();
    expect(
      screen.getByText('No loading or empty state, because nothing is loaded when it opens.'),
    ).toBeVisible();
    expect(frame()).toHaveAttribute('src', '/preview/sign-in?state=refused');
    expect(screen.getByRole('radio', {name: 'Refused'})).toBeChecked();
    expect(screen.queryByText(/has no state called/)).toBeNull();
  });

  it('changes the address when a state is chosen', async () => {
    const user = at('/templates/sign-in');
    expect(address()).toBe('/templates/sign-in?state=normal');
    const post = vi.spyOn(frame().contentWindow!, 'postMessage');
    const length = window.history.length;
    await user.click(screen.getByRole('radio', {name: 'Empty password'}));
    expect(address()).toBe('/templates/sign-in?state=empty-password');
    expect(window.history.length).toBe(length);
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:set-state', state: 'empty-password'},
      window.location.origin,
    );
  });

  it('follows the state the running form reports', async () => {
    at('/templates/sign-in');
    await fromPreview({type: 'astryx-zone:state', state: 'refused'});
    expect(address()).toBe('/templates/sign-in?state=refused');
    expect(screen.getByRole('radio', {name: 'Refused'})).toBeChecked();
  });

  it('brings a preview that loads late to the chosen state', async () => {
    const user = at('/templates/sign-in');
    await user.click(screen.getByRole('radio', {name: 'Refused'}));
    const post = vi.spyOn(frame().contentWindow!, 'postMessage');
    await fromPreview({type: 'astryx-zone:ready', state: 'normal'});
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:set-state', state: 'refused'},
      window.location.origin,
    );
  });

  it('uses a select for the state on a narrow screen', () => {
    setNarrowScreen(true);
    at('/templates/sign-in');
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByRole('combobox', {name: 'State'})).toBeVisible();
  });

  it('changes the state with the select on a narrow screen', async () => {
    setNarrowScreen(true);
    const user = at('/templates/sign-in');
    const post = vi.spyOn(frame().contentWindow!, 'postMessage');
    await user.click(screen.getByRole('combobox', {name: 'State'}));
    await user.click(screen.getByRole('option', {name: 'Refused'}));
    expect(address()).toBe('/templates/sign-in?state=refused');
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:set-state', state: 'refused'},
      window.location.origin,
    );
  });

  it('shows and copies the file that runs', async () => {
    const source = readFileSync('src/templates/sign-in/sign-in.tsx', 'utf8');
    const user = at('/templates/sign-in?state=refused');
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('tab', {name: 'Source'}));
    expect(address()).toBe('/templates/sign-in?state=refused&view=source');
    await user.click(screen.getByRole('button', {name: /copy/i}));
    expect(write).toHaveBeenCalledWith(source);
  });

  it('opens on the source tab when the address asks for it', () => {
    at('/templates/sign-in?view=source');
    expect(screen.getByRole('tab', {name: 'Source'})).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', {name: /copy/i})).toBeVisible();
  });
});

describe('Record list template page', () => {
  it('offers its five states and names none as left out', async () => {
    const user = at('/templates/record-list?state=no-match');
    expect(screen.getByRole('heading', {level: 1, name: 'Record list'})).toBeVisible();
    expect(screen.getAllByRole('radio').map(radio => radio.textContent)).toEqual([
      'Normal',
      'Loading',
      'Empty',
      'No match',
      'Error',
    ]);
    expect(screen.getByRole('radio', {name: 'No match'})).toBeChecked();
    expect(frame()).toHaveAttribute('src', '/preview/record-list?state=no-match');
    expect(screen.queryByText(/state, because/)).toBeNull();
    const post = vi.spyOn(frame().contentWindow!, 'postMessage');
    await user.click(screen.getByRole('radio', {name: 'Error'}));
    expect(address()).toBe('/templates/record-list?state=error');
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:set-state', state: 'error'},
      window.location.origin,
    );
  });

  it('shows and copies the file that runs', async () => {
    const source = readFileSync('src/templates/record-list/record-list.tsx', 'utf8');
    const user = at('/templates/record-list?view=source');
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', {name: /copy/i}));
    expect(write).toHaveBeenCalledWith(source);
  });

  it('shows normal with a message for an unknown state', () => {
    at('/templates/record-list?state=refused');
    expect(
      screen.getByText('Record list has no state called “refused”. Showing Normal.'),
    ).toBeVisible();
    expect(address()).toBe('/templates/record-list?state=normal');
  });
});

describe('Record detail in the gallery', () => {
  it('has a row with a picture for each of its four states, after Record list', () => {
    at('/');
    const row = screen.getByRole('region', {name: 'Record detail'});
    expect(within(row).getByText('One order in full, with an action that asks first')).toBeVisible();
    expect(within(row).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(
      ['normal', 'loading', 'empty', 'error'].map(s => `/templates/record-detail?state=${s}`),
    );
    expect(screen.getAllByRole('heading', {level: 2}).map(h => h.textContent).slice(0, 3)).toEqual([
      'Sign in',
      'Record list',
      'Record detail',
    ]);
  });

  it('offers the four states, names none as left out, and copies the file that runs', async () => {
    const source = readFileSync('src/templates/record-detail/record-detail.tsx', 'utf8');
    const user = at('/templates/record-detail?state=error');
    expect(screen.getAllByRole('radio').map(radio => radio.textContent)).toEqual([
      'Normal',
      'Loading',
      'Empty',
      'Error',
    ]);
    expect(screen.getByRole('radio', {name: 'Error'})).toBeChecked();
    expect(frame()).toHaveAttribute('src', '/preview/record-detail?state=error');
    expect(screen.queryByText(/state, because/)).toBeNull();
    await user.click(screen.getByRole('tab', {name: 'Source'}));
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', {name: /copy/i}));
    expect(write).toHaveBeenCalledWith(source);
  });
});

describe('Settings in the gallery', () => {
  const TRY =
    'To see a save fail, type “fail” in the Name field: while it is there, every save fails, the switches included.';

  it('has a row with its name, purpose and a picture for each of its three states', async () => {
    at('/');
    const row = screen.getByRole('region', {name: 'Settings'});
    expect(within(row).getByRole('heading', {level: 2, name: 'Settings'})).toBeVisible();
    expect(within(row).getByText('Edit account settings and save them')).toBeVisible();
    expect(within(row).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(
      ['normal', 'loading', 'error'].map(s => `/templates/settings?state=${s}`),
    );
    await comeNear(row);
    expect(pictureAddresses(row)).toEqual(
      ['normal', 'loading', 'error'].map(s => `/preview/settings?state=${s}`),
    );
  });

  it('says there is no empty state, how to try a failed save, and copies the file that runs', async () => {
    const source = readFileSync('src/templates/settings/settings.tsx', 'utf8');
    const user = at('/templates/settings?state=error');
    expect(screen.getByText('No empty state, because an account always has settings.')).toBeVisible();
    expect(screen.getByText(TRY)).toBeVisible();
    expect(screen.getAllByRole('radio').map(radio => radio.textContent)).toEqual([
      'Normal',
      'Loading',
      'Error',
    ]);
    expect(screen.getByRole('radio', {name: 'Error'})).toBeChecked();
    expect(frame()).toHaveAttribute('src', '/preview/settings?state=error');
    await user.click(screen.getByRole('tab', {name: 'Source'}));
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', {name: /copy/i}));
    expect(write).toHaveBeenCalledWith(source);
  });

  it('says nothing about trying a failure on another template', () => {
    at('/templates/record-detail');
    expect(screen.queryByText(/To see a save fail/)).toBeNull();
  });
});

describe('wrong addresses', () => {
  const MESSAGE = 'Sign in has no state called “error”. Showing Normal.';

  it('shows normal with a message for an unknown state', async () => {
    const user = at('/templates/sign-in?state=error');
    expect(screen.getByText(MESSAGE)).toBeVisible();
    expect(address()).toBe('/templates/sign-in?state=normal');
    expect(frame()).toHaveAttribute('src', '/preview/sign-in?state=normal');
    await user.click(screen.getByRole('button', {name: 'Dismiss'}));
    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.getByRole('tab', {name: 'Preview'})).toHaveFocus();
  });

  it('removes the message when a state is chosen', async () => {
    const user = at('/templates/sign-in?state=error');
    await user.click(screen.getByRole('radio', {name: 'Refused'}));
    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('cuts a long unknown name at 40 characters', () => {
    at(`/templates/sign-in?state=${'a'.repeat(50)}`);
    expect(screen.getByText(`Sign in has no state called “${'a'.repeat(40)}…”. Showing Normal.`)).toBeVisible();
  });

  it('says an unknown template does not exist and leads back to the gallery', () => {
    at('/templates/sing-in');
    expect(screen.getByRole('heading', {level: 1, name: 'No template at this address'})).toBeVisible();
    expect(screen.getByText('The link may be old or mistyped.')).toBeVisible();
    expect(screen.getByRole('link', {name: 'See all templates'})).toHaveAttribute('href', '/');
    expect(address()).toBe('/templates/sing-in');
  });
});
