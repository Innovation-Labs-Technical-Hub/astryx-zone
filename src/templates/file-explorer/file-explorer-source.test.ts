import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the File explorer file people copy', () => {
  testTemplateSource('file-explorer', [
    'loadSampleFiles',
    'loadFiles',
    'ROOT_NAME',
    'addFolder',
    'LOAD ON OPEN',
  ]);
});
