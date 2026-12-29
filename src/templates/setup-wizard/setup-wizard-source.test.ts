import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Setup wizard file people copy', () => {
  testTemplateSource('setup-wizard', [
    'createSampleWorkspace',
    'createWorkspace',
    'URL_PREFIX',
    'REGIONS',
    'ROLES',
    'PLANS',
    'SAMPLE',
    'taken',
  ]);
});
