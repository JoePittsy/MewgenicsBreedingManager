import { DetailsPanel } from '../details/DetailsPanel';
import { CatTable } from '../table/CatTable';
import { useIsFightClub, useRowContext, useRows, useShownColumns } from '../table/useRows';
import { Toolbar } from '../toolbar/Toolbar';

/** The main page: a list of cats, with the details of the selected one below. */
export function Roster() {
  const context = useRowContext();
  const rows = useRows(context);
  const columns = useShownColumns();
  const isFightClub = useIsFightClub();
  return (
    <>
      <Toolbar rows={rows} classes={context.classes} />
      <CatTable rows={rows} columns={columns} context={context} showsPartners={!isFightClub} />
      <DetailsPanel />
    </>
  );
}
