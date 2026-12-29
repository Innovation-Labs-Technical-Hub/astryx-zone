import {describe} from 'vitest';
import {testTemplateSource} from '../../test/template-source';

describe('the Kanban board file people copy', () => {
  testTemplateSource('kanban-board', [
    'loadSampleTasks',
    'loadTasks',
    'COLUMNS',
    'Sprint board',
    'NEXT_REF',
    'move',
    'addTask',
    'LOAD ON OPEN',
  ]);
});
