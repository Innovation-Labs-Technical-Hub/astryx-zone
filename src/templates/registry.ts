import type {ComponentType} from 'react';
import RecordDetail from './record-detail/record-detail';
import recordDetailSource from './record-detail/record-detail.tsx?raw';
import RecordList from './record-list/record-list';
import recordListSource from './record-list/record-list.tsx?raw';
import Settings from './settings/settings';
import settingsSource from './settings/settings.tsx?raw';
import SignIn from './sign-in/sign-in';
import signInSource from './sign-in/sign-in.tsx?raw';
import Dashboard from './dashboard/dashboard';
import dashboardSource from './dashboard/dashboard.tsx?raw';
import KanbanBoard from './kanban-board/kanban-board';
import kanbanBoardSource from './kanban-board/kanban-board.tsx?raw';
import FileExplorer from './file-explorer/file-explorer';
import fileExplorerSource from './file-explorer/file-explorer.tsx?raw';
import SetupWizard from './setup-wizard/setup-wizard';
import setupWizardSource from './setup-wizard/setup-wizard.tsx?raw';
import Checkout from './checkout/checkout';
import checkoutSource from './checkout/checkout.tsx?raw';
import ProductGallery from './product-gallery/product-gallery';
import productGallerySource from './product-gallery/product-gallery.tsx?raw';
import ProductDetail from './product-detail/product-detail';
import productDetailSource from './product-detail/product-detail.tsx?raw';
import LandingPage from './landing-page/landing-page';
import landingPageSource from './landing-page/landing-page.tsx?raw';
import AiChat from './ai-chat/ai-chat';
import aiChatSource from './ai-chat/ai-chat.tsx?raw';
import Messages from './messages/messages';
import messagesSource from './messages/messages.tsx?raw';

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
  /** How to reach what using the template alone would not show. */
  tryIt?: string;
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
  {
    id: 'settings',
    name: 'Settings',
    purpose: 'Edit account settings and save them',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: 'No empty state, because an account always has settings.',
    tryIt:
      'To see a save fail, type “fail” in the Name field: while it is there, every save fails, the switches included.',
    // The page only ever passes ids listed in `states`.
    Component: Settings as ComponentType<TemplateProps>,
    fileName: 'settings.tsx',
    source: settingsSource,
  },
  {
    id: 'dashboard',
    name: 'Dashboard',
    purpose: 'Figures at a glance, over a period you pick',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    // The page only ever passes ids listed in `states`.
    Component: Dashboard as ComponentType<TemplateProps>,
    fileName: 'dashboard.tsx',
    source: dashboardSource,
  },
  {
    id: 'kanban-board',
    name: 'Kanban board',
    purpose: 'Move tasks between columns',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    tryIt:
      'Drag a card to another column with a mouse, or use the menu on the card.',
    // The page only ever passes ids listed in `states`.
    Component: KanbanBoard as ComponentType<TemplateProps>,
    fileName: 'kanban-board.tsx',
    source: kanbanBoardSource,
  },
  {
    id: 'file-explorer',
    name: 'File explorer',
    purpose: 'Browse folders and see what is in them',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'no-match', label: 'No match'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    // The page only ever passes ids listed in `states`.
    Component: FileExplorer as ComponentType<TemplateProps>,
    fileName: 'file-explorer.tsx',
    source: fileExplorerSource,
  },
  {
    id: 'setup-wizard',
    name: 'Setup wizard',
    purpose: 'Set something up in four steps',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'missing', label: 'Missing details'},
      {id: 'creating', label: 'Creating'},
      {id: 'error', label: 'Error'},
      {id: 'done', label: 'Done'},
    ],
    leftOut: 'No loading or empty state, because nothing is loaded when it opens.',
    tryIt:
      'To see a refusal, use “taken” as the workspace URL and create the workspace.',
    // The page only ever passes ids listed in `states`.
    Component: SetupWizard as ComponentType<TemplateProps>,
    fileName: 'setup-wizard.tsx',
    source: setupWizardSource,
  },
  {
    id: 'checkout',
    name: 'Checkout',
    purpose: 'Take an address, a delivery choice and a payment',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'empty', label: 'Empty'},
      {id: 'missing', label: 'Missing details'},
      {id: 'placing', label: 'Placing order'},
      {id: 'error', label: 'Error'},
      {id: 'done', label: 'Done'},
    ],
    leftOut: 'No loading state, because the cart is already on the page when it opens.',
    tryIt:
      'To see a declined payment, use a card number of sixteen digits that ends in 0002. No card value is stored or sent to a payment service.',
    // The page only ever passes ids listed in `states`.
    Component: Checkout as ComponentType<TemplateProps>,
    fileName: 'checkout.tsx',
    source: checkoutSource,
  },
  {
    id: 'product-gallery',
    name: 'Product gallery',
    purpose: 'Browse, search and sort what is for sale',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'no-match', label: 'No match'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: '',
    // The page only ever passes ids listed in `states`.
    Component: ProductGallery as ComponentType<TemplateProps>,
    fileName: 'product-gallery.tsx',
    source: productGallerySource,
  },
  {
    id: 'product-detail',
    name: 'Product detail',
    purpose: 'One product, with options and an add to cart',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'error', label: 'Error'},
      {id: 'added', label: 'Added'},
      {id: 'sold-out', label: 'Sold out'},
    ],
    leftOut: '',
    tryIt:
      'To see a refused add, set the quantity above 5 and add to the cart.',
    // The page only ever passes ids listed in `states`.
    Component: ProductDetail as ComponentType<TemplateProps>,
    fileName: 'product-detail.tsx',
    source: productDetailSource,
  },
  {
    id: 'landing-page',
    name: 'Landing page',
    purpose: 'Say what you offer and collect addresses',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'missing', label: 'Missing details'},
      {id: 'sending', label: 'Sending'},
      {id: 'error', label: 'Error'},
      {id: 'done', label: 'Done'},
    ],
    leftOut: 'No loading or empty state, because the page shows fixed content.',
    tryIt:
      'To see a refusal, join with an address at example.org.',
    // The page only ever passes ids listed in `states`.
    Component: LandingPage as ComponentType<TemplateProps>,
    fileName: 'landing-page.tsx',
    source: landingPageSource,
  },
  {
    id: 'ai-chat',
    name: 'AI chat',
    purpose: 'Ask a helper and read its replies',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'empty', label: 'Empty'},
      {id: 'replying', label: 'Replying'},
      {id: 'error', label: 'Error'},
    ],
    leftOut: 'No loading state, because the conversation is held on the page; Replying covers the wait.',
    tryIt:
      'Replies are made up: no AI service is connected. To see a failed reply, send a message with the word “fail” in it.',
    // The page only ever passes ids listed in `states`.
    Component: AiChat as ComponentType<TemplateProps>,
    fileName: 'ai-chat.tsx',
    source: aiChatSource,
  },
  {
    id: 'messages',
    name: 'Messages',
    purpose: 'Conversations between people',
    states: [
      {id: 'normal', label: 'Normal'},
      {id: 'loading', label: 'Loading'},
      {id: 'empty', label: 'Empty'},
      {id: 'error', label: 'Error'},
      {id: 'unsent', label: 'Not sent'},
    ],
    leftOut: '',
    tryIt:
      'To see a message that is not sent, send one with the word “fail” in it.',
    // The page only ever passes ids listed in `states`.
    Component: Messages as ComponentType<TemplateProps>,
    fileName: 'messages.tsx',
    source: messagesSource,
  },
];

export const findTemplate = (id: string) =>
  templates.find(template => template.id === id);
