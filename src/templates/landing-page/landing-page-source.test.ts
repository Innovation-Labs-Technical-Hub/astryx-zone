import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Landing page file people copy', () => {
  testTemplateSource('landing-page', ['joinSampleList', 'join', 'Harbour Supplies', 'FEATURES', 'REFUSAL', 'Scene', 'SAMPLE_EMAIL', 'example.org', 'This is a demo, so']);
});
