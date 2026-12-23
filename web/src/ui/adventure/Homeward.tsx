import type { HomewardAdvice, HomewardReason } from '../../core/adventure/homeward';
import type { PartyCondition } from '../../core/adventure/condition';
import { areaName } from '../../core/gameData/areas';
import type { Adventure } from '../../core/model/adventure';
import { capitalised } from '../../core/text';
import { counted, listNames, percent } from '../shared/format';
import styles from './Adventure.module.css';
import { classOf, unfinished } from './names';
import { ReasonList } from './ReasonList';

interface HomewardProps {
  advice: HomewardAdvice;
  party: PartyCondition;
  adventure: Adventure;
}

function describeHaul({ coins, food, furnitureBoxes, backpack }: Adventure): string {
  const parts: [number, string, string][] = [
    [coins, 'coin', 'coins'],
    [food, 'food', 'food'],
    [furnitureBoxes, 'box', 'boxes'],
    [backpack.length, 'item', 'items'],
  ];
  return listNames(parts.filter(([count]) => count > 0).map(([count, one, many]) => counted(count, one, many)));
}

/** Each is a fact that reads as well for going on as for going home. */
function describe({ kind, cats, isFor }: HomewardReason, { advice, party, adventure }: HomewardProps): [string, string] {
  const names = listNames(cats.map(({ name }) => name));
  switch (kind) {
    case 'health':
      return [isFor === advice.shouldCarryOn ? 'Good health' : 'Low health', percent(party.health)];
    case 'critical':
      return ['Badly hurt', names];
    case 'small':
      return [`Only ${counted(party.members.length, 'cat', 'cats')}`, ''];
    case 'healing':
      return ['Healing to hand', listNames([...new Set(advice.healing.map(({ name }) => name))])];
    case 'new':
      return [unfinished(advice.goal?.id ?? ''), listNames(cats.map(classOf))];
    case 'keeper':
      return ['Too good to lose', names];
    case 'haul':
      return ['Haul to lose', describeHaul(adventure)];
    case 'gear':
      return ['Worn gear will break', ''];
  }
}

function titleOf({ shouldCarryOn, isTime, next }: HomewardAdvice, area: string): string {
  if (!isTime) return `${shouldCarryOn ? 'Carry on' : 'Go home'} after ${areaName(area)}`;
  if (!shouldCarryOn) return 'Go home';
  return next ? `Carry on to ${areaName(next.id)}` : 'Carry on';
}

/** Whether to carry on or go home, now or once the boss is beaten. */
export function Homeward(props: HomewardProps) {
  const { advice, adventure } = props;
  const notes = [!advice.isTime && 'as things stand', !advice.isClear && 'it’s close'].filter(Boolean);
  return (
    <section className={styles.route}>
      <h2>{titleOf(advice, adventure.area)}</h2>
      {notes.length > 0 && <p className={styles.via}>{capitalised(notes.join(', but '))}</p>}
      <ReasonList
        reasons={advice.reasons.map((reason) => {
          const [title, detail] = describe(reason, props);
          return { mark: reason.isFor ? 'plus' : 'minus', size: reason.size, title, detail };
        })}
      />
    </section>
  );
}
