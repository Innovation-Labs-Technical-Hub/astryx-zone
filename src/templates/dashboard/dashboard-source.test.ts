import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Dashboard file people copy', () => {
  testTemplateSource('dashboard', [
    'loadSampleReport',
    'loadReport',
    'PERIODS',
    'Harbour Supplies',
    'LOAD ON OPEN',
  ]);
});
