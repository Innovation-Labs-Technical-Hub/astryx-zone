import '@testing-library/jest-dom/vitest';
import {cleanup} from '@testing-library/react';
import {afterEach, vi} from 'vitest';

// jsdom has neither of these; Astryx components use both.
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', Observer);
vi.stubGlobal('IntersectionObserver', Observer);

export let narrowScreen = false;
export function setNarrowScreen(value: boolean) {
  narrowScreen = value;
}
window.matchMedia = (query: string) =>
  ({
    matches: narrowScreen && query.includes('max-width'),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

afterEach(() => {
  cleanup();
  narrowScreen = false;
  window.history.replaceState(null, '', '/');
});
