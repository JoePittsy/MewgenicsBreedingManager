import type { Gender } from '../../core/model/cat';
import type { Mark } from '../../storage/notes';
import type { Tag } from '../../storage/settings';
import { Icon } from '../shared/Icon';
import { MARK_STYLES } from '../shared/markStyles';
import { TagChip } from '../shared/TagChip';
import styles from './CatTable.module.css';

const GENDER_NAMES: Record<Gender, string> = { male: 'Male', female: 'Female', unknown: 'Unknown' };

export function GenderIcon({ gender }: { gender: Gender }) {
  return (
    <span className={styles[gender]}>
      <Icon name={gender} label={GENDER_NAMES[gender]} />
    </span>
  );
}

export function Marks({ marks }: { marks: readonly Mark[] }) {
  return marks.map((mark) => (
    <span key={mark} className={styles[mark]}>
      <Icon name={MARK_STYLES[mark].icon} label={MARK_STYLES[mark].name} />
    </span>
  ));
}

export function Tags({ ids, tags }: { ids: readonly string[]; tags: ReadonlyMap<string, Tag> }) {
  return ids.map((id) => {
    const tag = tags.get(id);
    return tag && <TagChip key={id} tag={tag} />;
  });
}

export function Relationships({ lover, hater }: { lover: string; hater: string }) {
  return (
    <>
      {lover && (
        <span className={styles.lover}>
          <Icon name="heart" label="Loves" size={13} /> {lover}
        </span>
      )}
      {hater && (
        <span className={styles.hater}>
          <Icon name="cross" label="Hates" size={13} /> {hater}
        </span>
      )}
    </>
  );
}
