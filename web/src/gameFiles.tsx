import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameFiles } from './ui/gameFiles/GameFiles';
import './ui/theme.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <GameFiles />
  </StrictMode>,
);
