import { lazy, Suspense } from 'react';
import { useSaveStore } from '../state/saveStore';
import { useIsPhone } from '../state/screen';
import { type Page, useViewStore } from '../state/viewStore';
import styles from './App.module.css';
import { DetailsDrawer } from './details/DetailsDrawer';
import { DropOverlay } from './DropOverlay';
import { FamilyTree } from './familyTree/FamilyTree';
import { Furniture } from './furniture/Furniture';
import { NotLoaded } from './NotLoaded';
import { MutationPlanner } from './mutationPlanner/MutationPlanner';
import { Pairs } from './pairs/Pairs';
import { PerfectPlanner } from './perfectPlanner/PerfectPlanner';
import { Recommendations } from './recommendations/Recommendations';
import { Rooms } from './rooms/Rooms';
import { Roster } from './roster/Roster';
import { Scoring } from './scoring/Scoring';
import { AreaTabs } from './topBar/AreaTabs';
import { DesktopOffer } from './topBar/DesktopOffer';
import { SubTabs, TopBar } from './topBar/TopBar';
import { Today } from './today/Today';
import { useSaveDrop } from './useSaveDrop';
import { Welcome } from './welcome/Welcome';

/** Comes with every item in the game, which no other page needs. */
const Adventure = lazy(() => import('./adventure/Adventure').catch(() => ({ default: NotLoaded })));

const PAGES: Record<Page, React.ComponentType> = {
  today: Today,
  adventure: Adventure,
  roster: Roster,
  recommendations: Recommendations,
  scoring: Scoring,
  pairs: Pairs,
  mutationPlanner: MutationPlanner,
  rooms: Rooms,
  perfectPlanner: PerfectPlanner,
  familyTree: FamilyTree,
  furniture: Furniture,
};

function Workspace() {
  const CurrentPage = PAGES[useViewStore((state) => state.page)];
  const isPhone = useIsPhone();
  return (
    <div className={styles.app}>
      <TopBar />
      <DesktopOffer />
      <div className={styles.workspace}>
        <main className={styles.page}>
          <SubTabs />
          <Suspense>
            <CurrentPage />
          </Suspense>
        </main>
        <DetailsDrawer />
      </div>
      {isPhone && <AreaTabs />}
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
