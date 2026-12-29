import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the AI chat file people copy', () => {
  testTemplateSource('ai-chat', ['replyWithSample', 'reply', 'SAMPLE_MESSAGES', 'SUGGESTIONS', 'UNANSWERED', 'Deck helper', 'Replies here are made up: no AI']);
});
