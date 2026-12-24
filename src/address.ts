import {findTemplate} from './templates/registry';

export type View = 'preview' | 'source';

export type Address =
  | {page: 'gallery'}
  | {page: 'template'; template: string; state: string; view: View; unknownState?: string}
  | {page: 'preview'; template: string; state: string}
  | {page: 'missing'};

export function templateAddress(template: string, state: string, view: View = 'preview') {
  return `/templates/${template}?state=${state}${view === 'source' ? '&view=source' : ''}`;
}

export const previewAddress = (template: string, state: string) =>
  `/preview/${template}?state=${state}`;

export function parseAddress(pathname: string, search: string): Address {
  if (pathname === '/') return {page: 'gallery'};
  const [, kind, id = ''] = pathname.replace(/\/$/, '').split('/');
  const template = findTemplate(id);
  const isKnownPath = pathname.replace(/\/$/, '') === `/${kind}/${id}`;
  if (!template || !isKnownPath || (kind !== 'templates' && kind !== 'preview')) {
    return {page: 'missing'};
  }
  const params = new URLSearchParams(search);
  const asked = params.get('state');
  const isKnownState = template.states.some(state => state.id === asked);
  const state = isKnownState ? asked! : 'normal';
  if (kind === 'preview') return {page: 'preview', template: id, state};
  return {
    page: 'template',
    template: id,
    state,
    view: params.get('view') === 'source' ? 'source' : 'preview',
    ...(asked && !isKnownState ? {unknownState: asked} : {}),
  };
}
