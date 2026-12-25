import {Banner} from '@astryxdesign/core/Banner';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {VStack} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useEffect, useRef, useState} from 'react';
import {previewAddress, templateAddress, type View} from './address';
import {listenTo, sendTo} from './preview-messages';
import type {Template} from './templates/registry';

const SHOWN_NAME_LENGTH = 40;

interface TemplatePageProps {
  template: Template;
  initialState: string;
  initialView: View;
  unknownState?: string;
}

export function TemplatePage({template, initialState, initialView, unknownState}: TemplatePageProps) {
  const [state, setState] = useState(initialState);
  const [view, setView] = useState<View>(initialView);
  const [hasNotice, setNotice] = useState(unknownState !== undefined);
  const isNarrow = useMediaQuery('(max-width: 639px)');
  const frame = useRef<HTMLIFrameElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const latestState = useRef(state);
  latestState.current = state;
  // The frame loads once; later changes reach it as messages.
  const [frameAddress] = useState(() => previewAddress(template.id, initialState));

  useEffect(() => {
    window.history.replaceState(null, '', templateAddress(template.id, state, view));
  }, [template.id, state, view]);

  useEffect(
    () =>
      listenTo(
        () => frame.current?.contentWindow ?? null,
        message => {
          if (message.type === 'astryx-zone:state') setState(message.state);
          if (message.type === 'astryx-zone:ready' && message.state !== latestState.current) {
            sendTo(frame.current!.contentWindow!, {
              type: 'astryx-zone:set-state',
              state: latestState.current,
            });
          }
        },
      ),
    [],
  );

  function chooseState(next: string) {
    setState(next);
    setNotice(false);
    const target = frame.current?.contentWindow;
    if (target) sendTo(target, {type: 'astryx-zone:set-state', state: next});
  }

  const asked = unknownState ?? '';
  const shownName =
    asked.length > SHOWN_NAME_LENGTH ? `${asked.slice(0, SHOWN_NAME_LENGTH)}…` : asked;

  return (
    <VStack gap={4} hAlign="stretch">
      <VStack gap={1}>
        <Heading level={1}>{template.name}</Heading>
        <Text>{template.purpose}</Text>
        <Text type="supporting" color="secondary">
          {template.leftOut}
        </Text>
        {template.tryIt && (
          <Text type="supporting" color="secondary">
            {template.tryIt}
          </Text>
        )}
      </VStack>
      {hasNotice && (
        <Banner
          status="info"
          title={`${template.name} has no state called “${shownName}”. Showing Normal.`}
          isDismissable
          dismissLabel="Dismiss"
          onDismiss={() => {
            setNotice(false);
            tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
          }}
        />
      )}
      <div ref={tabs}>
        <TabList
          role="tablist"
          aria-label="View"
          hasDivider
          value={view}
          onChange={next => setView(next as View)}>
          <Tab value="preview" label="Preview" panelId="panel-preview" />
          <Tab value="source" label="Source" panelId="panel-source" />
        </TabList>
      </div>
      <div id="panel-preview" role="tabpanel" aria-label="Preview" hidden={view !== 'preview'}>
        <VStack gap={4} hAlign="stretch">
          {isNarrow ? (
            <Selector
              label="State"
              width="100%"
              options={template.states.map(({id, label}) => ({value: id, label}))}
              value={state}
              onChange={chooseState}
            />
          ) : (
            <SegmentedControl label="State" value={state} onChange={chooseState}>
              {template.states.map(({id, label}) => (
                <SegmentedControlItem key={id} value={id} label={label} />
              ))}
            </SegmentedControl>
          )}
          <iframe
            ref={frame}
            className="stage"
            title={`${template.name}, live preview`}
            src={frameAddress}
          />
        </VStack>
      </div>
      <div id="panel-source" role="tabpanel" aria-label="Source" hidden={view !== 'source'}>
        <CodeBlock
          code={template.source}
          language="tsx"
          title={template.fileName}
          hasLineNumbers
          width="100%"
        />
      </div>
    </VStack>
  );
}
