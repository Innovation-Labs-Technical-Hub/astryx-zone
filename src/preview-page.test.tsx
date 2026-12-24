import {act, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {App} from './app';

const at = (address: string) => {
  window.history.replaceState(null, '', address);
  const post = vi.spyOn(window, 'postMessage');
  render(<App />);
  return post;
};
const fromPage = (data: unknown) =>
  act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {data, origin: window.location.origin, source: window}),
    );
  });

describe('preview page', () => {
  it('holds only the template, in the state of its address', () => {
    at('/preview/sign-in?state=empty-password');
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });

  it('switches state when the template page asks', async () => {
    const post = at('/preview/sign-in');
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:ready', state: 'normal'},
      window.location.origin,
    );
    await fromPage({type: 'astryx-zone:set-state', state: 'refused'});
    expect(screen.getByText('Sign-in failed').closest('[role="alert"]')).not.toBeNull();
  });

  it('tells the template page which state the form is in', async () => {
    const post = at('/preview/sign-in');
    await userEvent.setup().click(screen.getByRole('button', {name: 'Sign in'}));
    expect(post).toHaveBeenCalledWith(
      {type: 'astryx-zone:state', state: 'empty-password'},
      window.location.origin,
    );
  });
});

describe('Record list preview', () => {
  it('opens in its error state without reporting it back, and takes another on request', async () => {
    const post = at('/preview/record-list?state=error');
    expect(screen.getByText('Orders could not be loaded').closest('[role="alert"]')).not.toBeNull();
    expect(post).not.toHaveBeenCalledWith(
      expect.objectContaining({type: 'astryx-zone:state'}),
      expect.anything(),
    );
    await fromPage({type: 'astryx-zone:set-state', state: 'empty'});
    expect(screen.getByRole('heading', {name: 'No orders yet'})).toBeVisible();
  });
});

describe('messages from elsewhere', () => {
  it('ignores a message from another window of this site', async () => {
    at('/preview/sign-in');
    const other = document.body.appendChild(document.createElement('iframe'));
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {type: 'astryx-zone:set-state', state: 'refused'},
          origin: window.location.origin,
          source: other.contentWindow,
        }),
      );
    });
    expect(screen.queryByText('Sign-in failed')).toBeNull();
    other.remove();
  });

  it('ignores a message from another site', async () => {
    at('/preview/sign-in');
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {type: 'astryx-zone:set-state', state: 'refused'},
          origin: 'https://example.com',
          source: window,
        }),
      );
    });
    expect(screen.queryByText('Sign-in failed')).toBeNull();
  });
});
