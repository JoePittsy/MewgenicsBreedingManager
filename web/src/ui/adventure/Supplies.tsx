import { describeItems } from '../../core/adventure/belongings';
import { areaName } from '../../core/gameData/areas';
import type { Adventure } from '../../core/model/adventure';
import { capitalised } from '../../core/text';
import { Facts } from '../details/Facts';
import { CatLinks } from '../shared/CatLinks';
import { listNames } from '../shared/format';
import { Traits } from '../details/Traits';

/** What the party has gathered so far, and who it lost. */
export function Supplies({ adventure }: { adventure: Adventure }) {
  const { teamName, party, lost, coins, food, furnitureBoxes, backpack } = adventure;
  const cleared = [...new Set(party.flatMap(({ areasCleared }) => areasCleared))];
  return (
    <>
      <h2>{teamName || 'So far'}</h2>
      <Facts
        facts={[
          ['Coins', String(coins)],
          ['Food', String(food)],
          ['Furniture', furnitureBoxes > 0 ? `${furnitureBoxes} ${furnitureBoxes === 1 ? 'box' : 'boxes'}` : ''],
          ['Lost', lost.length === 0 ? 'nobody' : ''],
        ]}
      />
      {cleared.length > 0 && <p>Cleared: {capitalised(listNames(cleared.map(areaName)))}.</p>}
      {lost.length > 0 && (
        <section>
          <h3>Lost on the way</h3>
          <CatLinks keys={lost} />
        </section>
      )}
      <Traits title="In the backpack" traits={describeItems(backpack)} />
    </>
  );
}
