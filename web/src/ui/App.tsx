import { useSaveStore } from '../state/saveStore';
import styles from './App.module.css';
import { DetailsPanel } from './details/DetailsPanel';
import { DropOverlay } from './DropOverlay';
import { Header } from './header/Header';
import { NoticeBar } from './header/NoticeBar';
import { Sidebar } from './sidebar/Sidebar';
import { CatTable } from './table/CatTable';
import { useSaveDrop } from './useSaveDrop';
import { Welcome } from './welcome/Welcome';

function Workspace() {
  return (
    <div className={styles.app}>
      <Header />
      <NoticeBar />
      <main className={styles.workspace}>
        <Sidebar />
        <CatTable />
        <DetailsPanel />
      </main>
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
