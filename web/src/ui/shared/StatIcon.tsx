import type { Stat } from '../../core/model/stats';
import { STAT_NAMES } from './statNames';
import styles from './StatIcon.module.css';

/** The game's own drawings. Windows can't have a file called `CON`, so their names start with `stat-`. */
const ICONS = import.meta.glob<string>('./statIcons/*.svg', { eager: true, query: '?url', import: 'default' });

export function StatIcon({ stat }: { stat: Stat }) {
  return <img className={styles.icon} src={ICONS[`./statIcons/stat-${stat}.svg`]} alt={STAT_NAMES[stat]} title={STAT_NAMES[stat]} />;
}
