import { useSaveStore } from '../state/saveStore';
import { type Page, useViewStore } from '../state/viewStore';
import styles from './App.module.css';
import { DropOverlay } from './DropOverlay';
import { NoticeBar } from './notice/NoticeBar';
import { Recommendations } from './recommendations/Recommendations';
import { Roster } from './roster/Roster';
import { Sidebar } from './sidebar/Sidebar';
import { StatusBar } from './statusBar/StatusBar';
import { useSaveDrop } from './useSaveDrop';
import { Welcome } from './welcome/Welcome';

const PAGES: Record<Page, () => React.JSX.Element> = { roster: Roster, recommendations: Recommendations };

function Workspace() {
  const CurrentPage = PAGES[useViewStore((state) => state.page)];
  return (
    <div className={styles.app}>
      <NoticeBar />
      <div className={styles.workspace}>
        <Sidebar />
        <main className={styles.page}>
          <CurrentPage />
        </main>
      </div>
      <StatusBar />
    </div>
  );
}

export function App() {
  const isDragging = useSaveDrop();
  const isStarting = useSaveStore((state) => state.isStarting);
  const isOpen = useSaveStore((state) => state.open !== null);
  if (isStarting) return null; // Lasts a moment, so a loading screen would only flash.
  return (
    <>
      {isOpen ? <Workspace /> : <Welcome />}
      {isDragging && <DropOverlay />}
    </>
  );
}
