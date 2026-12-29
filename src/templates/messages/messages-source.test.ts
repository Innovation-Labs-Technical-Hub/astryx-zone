import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Messages file people copy', () => {
  testTemplateSource('messages', ['loadSampleThreads', 'loadThreads', 'sendSample', 'send', 'SAMPLE_THREADS', 'UNSENT_TEXT', 'en-GB', 'This is a demo: nobody receives what you', 'LOAD ON OPEN']);
});
