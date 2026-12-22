import { useViewStore } from '../../state/viewStore';
import { useCats } from '../../state/visibleCats';
import { LimitsButton } from '../dialogs/LimitsDialog';
import { filterName } from '../filterNames';
import { Button } from '../shared/Button';
import inputs from '../shared/Input.module.css';
import type { Column } from '../table/column';
import { ExportMenu } from '../table/ExportMenu';
import type { Row, RowContext } from '../table/row';
import { toSheet } from '../table/toSheet';
import { ColumnMenu } from './ColumnMenu';
import { MarkButtons } from './MarkButtons';
import { SuggestParty } from './SuggestParty';
import { TagMenu } from './TagMenu';
import styles from './Toolbar.module.css';

interface ToolbarProps {
  rows: readonly Row[];
  columns: readonly Column[];
  context: RowContext;
}

export function Toolbar({ rows, columns, context }: ToolbarProps) {
  const total = useCats().length;
  const { filter, search, pinnedOnly } = useViewStore();
  const isFightClub = filter === 'fightClub';
  const isGraded = filter === 'exceptional' || filter === 'donation';
  return (
    <header className={styles.toolbar}>
      <h2>{filterName(filter)}</h2>
      <span className={styles.count}>
        {rows.length} / {total} cats
      </span>
      {isGraded && <LimitsButton />}
      <MarkButtons />
      <TagMenu />
      <Button
        pressed={pinnedOnly}
        title="Show only pinned cats"
        onClick={() => useViewStore.setState({ pinnedOnly: !pinnedOnly })}
      >
        Pinned only
      </Button>
      <input
        type="search"
        className={`${inputs.input} ${styles.search}`}
        placeholder="Search cats, abilities, mutations"
        aria-label="Search cats, abilities and mutations"
        value={search}
        onChange={({ target }) => useViewStore.setState({ search: target.value })}
      />
      {isFightClub ? <SuggestParty rows={rows} classes={context.classes} /> : <ColumnMenu />}
      <ExportMenu name={filterName(filter)} makeSheet={() => toSheet(rows, columns, context)} />
    </header>
  );
}
