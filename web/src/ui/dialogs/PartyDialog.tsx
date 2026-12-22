import type { PartyMember } from '../../core/adventure/party';
import type { Cat } from '../../core/model/cat';
import { STATS } from '../../core/model/stats';
import { selectCats } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { CatPicture } from '../shared/CatPicture';
import { listNames } from '../shared/format';
import { StatIcon } from '../shared/StatIcon';
import { Dialog } from './Dialog';
import styles from './PartyDialog.module.css';

interface PartyDialogProps {
  party: readonly PartyMember[];
  /** Cats left out because they are worth breeding. */
  keepers: readonly Cat[];
  onClose(): void;
}

/** A cat, the class to give it, and the stats that make it a good one. */
function Member({ cat, fit: { info } }: PartyMember) {
  return (
    <li>
      <CatPicture cat={cat} size={76} isFramed />
      <div>
        <h3>{cat.name}</h3>
        <p>{info.name}</p>
      </div>
      <dl>
        {info.growth.map((i) => (
          <div key={i}>
            <dt>{STATS[i] && <StatIcon stat={STATS[i]} />}</dt>
            <dd>{(cat.totalStats[i] ?? 0) + (info.bonuses[i] ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function StayingHome({ keepers }: { keepers: readonly Cat[] }) {
  return (
    <details className={styles.home}>
      <summary>
        {keepers.length} {keepers.length === 1 ? 'cat stays' : 'cats stay'} home to breed
      </summary>
      <p>{listNames(keepers.map(({ name }) => name))}. To keep another cat home, mark it as must breed.</p>
    </details>
  );
}

export function PartyDialog({ party, keepers, onClose }: PartyDialogProps) {
  if (party.length === 0) {
    return (
      <Dialog title="Suggested party" onClose={onClose}>
        <p>None of the cats on show can go on an adventure without leaving the breeding pool.</p>
      </Dialog>
    );
  }
  const select = () => {
    selectCats(party.map(({ cat }) => cat.key));
    onClose();
  };
  return (
    <Dialog
      title="Suggested party"
      onClose={onClose}
      actions={
        <Button look="primary" onClick={select}>
          Select them in the list
        </Button>
      }
    >
      <ul className={styles.party}>
        {party.map((member) => (
          <Member key={member.cat.key} {...member} />
        ))}
      </ul>
      <p className={styles.quiet}>The stats are the ones that matter most to the class, with its bonuses included.</p>
      {keepers.length > 0 && <StayingHome keepers={keepers} />}
    </Dialog>
  );
}
