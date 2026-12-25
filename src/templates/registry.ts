import type {ComponentType} from 'react';
import RecordDetail from './record-detail/record-detail';
import recordDetailSource from './record-detail/record-detail.tsx?raw';
import RecordList from './record-list/record-list';
import recordListSource from './record-list/record-list.tsx?raw';
import SignIn from './sign-in/sign-in';
import signInSource from './sign-in/sign-in.tsx?raw';

export interface TemplateProps {
  initialState?: string;
  onStateChange?: (state: string) => void;
}

export interface Template {
  id: string;
  name: string;
  purpose: string;
  states: {id: string; label: string}[];
  /** Says which states the template has no use for, and why. Empty when it has them all. */
  leftOut: string;
  Component: ComponentType<TemplateProps>;
  fileName: string;
  /** The text of the file that `Component` comes from. */
  source: string;
}

export const templates: Template[] = [
  {
    id: 'sign-in',
    name: 'Sign in',
    purpose: 'For any app with accounts',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'submitting', label: 'Submitting'},
      {id: 'empty-password', label: 'Empty password'},
      {id: 'refused', label: 'Refused'},
    ],
    leftOut: 'No loading or empty state, because nothing is loaded when it opens.',
    // The page only ever passes ids listed in `states`.
    Component: SignIn as ComponentType<TemplateProps>,
    fileName: 'sign-in.tsx',
    source: signInSource,
  },
  {
    id: 'record-list',
    name: 'Record list',
    purpose: 'For admin and back-office tools',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'no-match', label: 'No match'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    // The page only ever passes ids listed in `states`.
    Component: RecordList as ComponentType<TemplateProps>,
    fileName: 'record-list.tsx',
    source: recordListSource,
  },
  {
    id: 'record-detail',
    name: 'Record detail',
    purpose: 'One order in full, with an action that asks first',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    // The page only ever passes ids listed in `states`.
    Component: RecordDetail as ComponentType<TemplateProps>,
    fileName: 'record-detail.tsx',
    source: recordDetailSource,
  },
];

export const findTemplate = (id: string) =>
  templates.find(template => template.id === id);
