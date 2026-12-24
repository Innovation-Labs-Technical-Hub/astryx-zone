// What the template page and the preview frame inside it say to each other.
export type PreviewMessage =
  | {type: 'astryx-zone:set-state'; state: string}
  | {type: 'astryx-zone:ready'; state: string}
  | {type: 'astryx-zone:state'; state: string};

export function sendTo(target: Window, message: PreviewMessage) {
  target.postMessage(message, window.location.origin);
}

export function listenTo(source: () => Window | null, receive: (message: PreviewMessage) => void) {
  const listener = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== source()) return;
    receive(event.data as PreviewMessage);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
