import { useSettingsStore } from '../../state/settingsStore';
import { DetailsPanel } from '../details/DetailsPanel';
import { CatTable } from '../table/CatTable';
import { PICTURE_ROW_HEIGHT, ROW_HEIGHT } from '../table/sizes';
import { useIsFightClub, useRowContext, useRows, useShownColumns } from '../table/useRows';
import { Toolbar } from '../toolbar/Toolbar';

/** The main page: a list of cats, with the details of the selected one below. */
export function Roster() {
  const context = useRowContext();
  const rows = useRows(context);
  const columns = useShownColumns();
  const isFightClub = useIsFightClub();
  const rowHeight = useSettingsStore((state) => state.showPictures) ? PICTURE_ROW_HEIGHT : ROW_HEIGHT;
  return (
    <>
      <Toolbar rows={rows} columns={columns} context={context} />
      <CatTable rows={rows} columns={columns} context={context} showsPartners={!isFightClub} rowHeight={rowHeight} />
      <DetailsPanel />
    </>
  );
}
