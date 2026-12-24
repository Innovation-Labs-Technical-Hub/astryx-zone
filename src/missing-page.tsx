import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';

export function MissingPage() {
  return (
    <EmptyState
      headingLevel={1}
      title="No template at this address"
      description="The link may be old or mistyped."
      actions={<Button label="See all templates" href="/" />}
    />
  );
}
