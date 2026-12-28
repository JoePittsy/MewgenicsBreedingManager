import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { keepForOffline } from './offline/register';
import { followAddress } from './state/history';
import { resumePairing } from './state/pairedPc';
import { restoreLastSave } from './state/saveActions';
import { isInstalled } from './state/screen';
import { openSettings } from './state/settingsStore';
import { followSharedLinks } from './state/sharedLink';
import { App } from './ui/App';
import './ui/theme.css';
import { AREAS } from './ui/topBar/areas';

followAddress(AREAS.flatMap(({ pages }) => pages.map(([page]) => page)));
void openSettings();
void restoreLastSave().then(resumePairing).then(followSharedLinks);

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
keepForOffline();
// Browsers may otherwise clear pins, marks and tags to save space. Some would ask first, so this is only for the app.
if (isInstalled()) void navigator.storage.persist();
