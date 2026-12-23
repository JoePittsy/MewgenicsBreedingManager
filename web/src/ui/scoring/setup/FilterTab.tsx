import { changeDetailed, useProfile } from '../../../state/scoringProfiles';
import { Checkbox } from '../../shared/Checkbox';
import { ConditionGroupEditor } from './ConditionGroupEditor';
import styles from './Setup.module.css';

/** Which cats to list. The scores stay the same. */
export function FilterTab() {
  const { filter } = useProfile().detailed;
  return (
    <>
      <p className={styles.hint}>Hidden cats still count towards scores.</p>
      <Checkbox
        label="Use this filter"
        isOn={filter.isOn}
        onChange={(isOn) => changeDetailed({ filter: { ...filter, isOn } })}
      />
      <ConditionGroupEditor
        group={filter}
        onChange={(group) => changeDetailed({ filter: { ...group, isOn: filter.isOn } })}
      />
    </>
  );
}
