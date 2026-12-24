import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useEffect, useRef, useState} from 'react';
import {previewAddress, templateAddress} from './address';
import {templates, type Template} from './templates/registry';

// The width each picture is drawn at before it is scaled down.
const PICTURE_WIDTH = 400;
const PICTURE_RATIO = 4 / 5;

/** The running template, scaled down and shut off from pointer, keyboard and screen reader. */
function Picture({template, state}: {template: Template; state: string}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const element = box.current!;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth) setScale(element.clientWidth / PICTURE_WIDTH);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="picture" inert aria-hidden="true">
      <iframe
        src={previewAddress(template.id, state)}
        title={`${template.name} picture`}
        tabIndex={-1}
        width={PICTURE_WIDTH}
        height={PICTURE_WIDTH / PICTURE_RATIO}
        style={{transform: `scale(${scale})`}}
      />
    </div>
  );
}

export function GalleryPage() {
  return (
    <>
      <header className="gallery-head">
        <Heading level={1}>Templates</Heading>
        <Text color="secondary">Screens for React and Astryx. Pick a state to open it.</Text>
      </header>
      {templates.map(template => (
        <section key={template.id} className="gallery-row" aria-labelledby={`row-${template.id}`}>
          <div>
            <Heading level={2} id={`row-${template.id}`}>
              {template.name}
            </Heading>
            <Text color="secondary">{template.purpose}</Text>
          </div>
          <ul className="gallery-states">
            {template.states.map(({id, label}) => (
              <li key={id}>
                <ClickableCard
                  label={`${template.name}, ${label}`}
                  href={templateAddress(template.id, id)}
                  padding={0}>
                  <AspectRatio ratio={PICTURE_RATIO}>
                    <Picture template={template} state={id} />
                  </AspectRatio>
                  <div className="gallery-caption">
                    <Text type="supporting" weight="bold">
                      {label}
                    </Text>
                  </div>
                </ClickableCard>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
