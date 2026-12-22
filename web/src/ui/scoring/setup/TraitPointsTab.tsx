import { changeSimple, useProfile } from '../../../state/scoringProfiles';
import { NumberField } from '../../shared/NumberField';
import styles from './Setup.module.css';
import { TraitList } from '../../traits/TraitList';

/** Points for each trait, for Simple scoring. */
export function TraitPointsTab() {
  const { traits } = useProfile().simple;
  const change = (key: string, points: number) => {
    const { [key]: _previous, ...others } = traits;
    changeSimple({ traits: points === 0 ? others : { ...others, [key]: points } });
  };
  return (
    <>
      <p className={styles.hint}>Every cat with the trait gets these points. Take points away for traits you don't want.</p>
      <TraitList isDone={({ key }) => key in traits}>
        {({ key }) => (
          <NumberField label="Points" value={traits[key] ?? 0} onChange={(points) => change(key, points)} />
        )}
      </TraitList>
    </>
  );
}
