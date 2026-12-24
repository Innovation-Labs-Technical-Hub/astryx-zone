import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/theme-neutral/theme.css';
import './app.css';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Theme} from '@astryxdesign/core/theme';
import {TopNav, TopNavHeading} from '@astryxdesign/core/TopNav';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {useState} from 'react';
import {parseAddress} from './address';
import {GalleryPage} from './gallery-page';
import {MissingPage} from './missing-page';
import {PreviewPage} from './preview-page';
import {TemplatePage} from './template-page';
import {findTemplate} from './templates/registry';

export function App() {
  // Read once: every link between pages loads a new document.
  const [address] = useState(() =>
    parseAddress(window.location.pathname, window.location.search),
  );

  if (address.page === 'preview') {
    return (
      <PreviewPage template={findTemplate(address.template)!} initialState={address.state} />
    );
  }

  return (
    <Theme theme={neutralTheme} mode="light">
      <AppShell
        height="auto"
        variant="section"
        topNav={
          <TopNav
            label="Main"
            heading={<TopNavHeading heading="astryx-zone" headingHref="/" />}
          />
        }>
        <div className="page">
          {address.page === 'gallery' && <GalleryPage />}
          {address.page === 'template' && (
            <TemplatePage
              template={findTemplate(address.template)!}
              initialState={address.state}
              initialView={address.view}
              unknownState={address.unknownState}
            />
          )}
          {address.page === 'missing' && <MissingPage />}
        </div>
      </AppShell>
    </Theme>
  );
}
