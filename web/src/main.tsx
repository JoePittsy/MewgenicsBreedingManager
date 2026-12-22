import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { keepForOffline } from './offline/register';
import { restoreLastSave } from './state/saveActions';
import { openSettings } from './state/settingsStore';
import { App } from './ui/App';
import './ui/theme.css';

void openSettings();
void restoreLastSave();

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
keepForOffline();
