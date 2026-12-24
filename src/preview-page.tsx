import {useEffect, useState} from 'react';
import {listenTo, sendTo} from './preview-messages';
import type {Template} from './templates/registry';

export function PreviewPage({template, initialState}: {template: Template; initialState: string}) {
  // A new `run` mounts the template afresh, so it starts cleanly in `state`.
  const [{state, run}, setShown] = useState({state: initialState, run: 0});

  useEffect(() => {
    const stop = listenTo(
      () => window.parent,
      message => {
        if (message.type !== 'astryx-zone:set-state') return;
        setShown(shown => ({state: message.state, run: shown.run + 1}));
      },
    );
    sendTo(window.parent, {type: 'astryx-zone:ready', state: initialState});
    return stop;
  }, [initialState]);

  return (
    <template.Component
      key={run}
      initialState={state}
      onStateChange={next => sendTo(window.parent, {type: 'astryx-zone:state', state: next})}
    />
  );
}
