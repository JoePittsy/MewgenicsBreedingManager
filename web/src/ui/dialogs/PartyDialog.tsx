import type { PartyMember } from '../../core/adventure/party';
import type { Cat } from '../../core/model/cat';
import { STATS } from '../../core/model/stats';
import { selectCats } from '../../state/viewStore';
import { Button } from '../shared/Button';
import { Dialog } from './Dialog';
import styles from './PartyDialog.module.css';

interface PartyDialogProps {
  party: readonly PartyMember[];
  /** Cats left out because they are worth breeding. */
  keepers: readonly Cat[];
  hasClasses: boolean;
  onClose(): void;
}

function describeStats({ cat, fit: { info } }: PartyMember): string {
  return info.growth.map((i) => `${STATS[i]} ${(cat.totalStats[i] ?? 0) + (info.bonuses[i] ?? 0)}`).join(', ');
}

function PartyTable({ party }: { party: readonly PartyMember[] }) {
  return (
    <table className={styles.party}>
      <thead>
        <tr>
          <th>Cat</th>
          <th>Class</th>
          <th>Fit</th>
          <th>Key stats, with class bonuses</th>
        </tr>
      </thead>
      <tbody>
        {party.map((member) => (
          <tr key={member.cat.key}>
            <td>{member.cat.name}</td>
            <td>{member.fit.info.name}</td>
            <td>{member.fit.score}</td>
            <td>{describeStats(member)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PartyDialog({ party, keepers, hasClasses, onClose }: PartyDialogProps) {
  if (party.length === 0) {
    const reason = hasClasses
      ? 'None of the cats on show can go on an adventure without leaving the breeding pool.'
      : "Suggestions need class details from the game's files, which the web version can't read yet.";
    return (
      <Dialog title="Suggested party" onClose={onClose}>
        <p>{reason}</p>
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
          Select in table
        </Button>
      }
    >
      <PartyTable party={party} />
      <p className={styles.hint}>
        Fit adds up the three stats a class raises when it levels up. To keep a cat at home, mark it as must breed.
      </p>
      {keepers.length > 0 && <p className={styles.hint}>Kept home: {keepers.map((cat) => cat.name).join(', ')}.</p>}
    </Dialog>
  );
}
