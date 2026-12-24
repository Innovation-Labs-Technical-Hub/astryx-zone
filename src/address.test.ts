import {describe, expect, it} from 'vitest';
import {parseAddress, templateAddress} from './address';

describe('addresses', () => {
  it('gives each template and state its own address that reads back', () => {
    for (const state of ['normal', 'submitting', 'empty-password', 'refused']) {
      const url = new URL(templateAddress('sign-in', state), 'http://x');
      expect(parseAddress(url.pathname, url.search)).toEqual({
        page: 'template',
        template: 'sign-in',
        state,
        view: 'preview',
      });
    }
  });

  it('keeps the source tab in the address', () => {
    expect(templateAddress('sign-in', 'refused', 'source')).toBe(
      '/templates/sign-in?state=refused&view=source',
    );
    expect(parseAddress('/templates/sign-in', '?view=source')).toMatchObject({view: 'source'});
  });

  it('reads the gallery, the bare template and the preview', () => {
    expect(parseAddress('/', '')).toEqual({page: 'gallery'});
    expect(parseAddress('/templates/sign-in/', '')).toMatchObject({state: 'normal'});
    expect(parseAddress('/preview/sign-in', '?state=refused')).toEqual({
      page: 'preview',
      template: 'sign-in',
      state: 'refused',
    });
  });

  it('shows normal for an unknown state and remembers what was asked', () => {
    expect(parseAddress('/templates/sign-in', '?state=error')).toMatchObject({
      page: 'template',
      state: 'normal',
      unknownState: 'error',
    });
    expect(parseAddress('/preview/sign-in', '?state=error')).toMatchObject({state: 'normal'});
  });

  it('reports an unknown template or page as missing', () => {
    for (const path of ['/templates/sing-in', '/templates/constructor', '/preview/nope', '/nope']) {
      expect(parseAddress(path, '')).toEqual({page: 'missing'});
    }
  });
});
