import { useSaveStore } from '../state/saveStore';
import { type Page, useViewStore } from '../state/viewStore';
import styles from './App.module.css';
import { DropOverlay } from './DropOverlay';
import { FamilyTree } from './familyTree/FamilyTree';
import { Furniture } from './furniture/Furniture';
import { MutationPlanner } from './mutationPlanner/MutationPlanner';
import { NoticeBar } from './notice/NoticeBar';
import { Pairs } from './pairs/Pairs';
import { PerfectPlanner } from './perfectPlanner/PerfectPlanner';
import { Recommendations } from './recommendations/Recommendations';
import { RoomOptimizer } from './roomOptimizer/RoomOptimizer';
import { Roster } from './roster/Roster';
import { Scoring } from './scoring/Scoring';
import { Sidebar } from './sidebar/Sidebar';
import { StatusBar } from './statusBar/StatusBar';
import { useSaveDrop } from './useSaveDrop';
import { Welcome } from './welcome/Welcome';

const PAGES: Record<Page, () => React.ReactNode> = {
  roster: Roster,
  recommendations: Recommendations,
  scoring: Scoring,
  pairs: Pairs,
  mutationPlanner: MutationPlanner,
  roomOptimizer: RoomOptimizer,
  perfectPlanner: PerfectPlanner,
  familyTree: FamilyTree,
  furniture: Furniture,
};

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
