import type {ComponentType} from 'react';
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
  /** Says which states the template has no use for, and why. */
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
];

export const findTemplate = (id: string) =>
  templates.find(template => template.id === id);
