/** What the template tests look for on the page. */
export const announced = () =>
  [...document.querySelectorAll('[data-astryx-live-region]')].map(node => node.textContent).join(' ');

/** A call that each test answers when it chooses. */
export function manual<A extends unknown[], T>() {
  const calls: {args: A; resolve(value: T): void; reject(error: Error): void}[] = [];
  const call = (...args: A) =>
    new Promise<T>((resolve, reject) => calls.push({args, resolve, reject}));
  return {call, calls};
}

/** Leaves out what is there for a screen reader to announce, which repeats the page. */
export const ON_PAGE = {ignore: '[data-astryx-live-region], [data-astryx-live-region] *, script, style'};

/** A banner on the page that says this. Announcements use `alert` regions of their own. */
export const notice = (text: string) =>
  [...document.querySelectorAll('[role="alert"]')].find(
    node => !node.closest('[data-astryx-live-region]') && node.textContent?.includes(text),
  );
