import { LinkButton } from './Button';
import { SaveFilePicker } from './SaveFilePicker';
import styles from './Steps.module.css';

const STEAM_SAVES = 'https://store.steampowered.com/account/remotestorage';

/** How to get a save onto a device that the game isn't played on. Steam only lets a game's own makers do this for the player. */
export function SteamSteps() {
  return (
    <div>
      <ol className={styles.steps}>
        <li>
          <LinkButton href={STEAM_SAVES}>Open your Steam saves</LinkButton>
        </li>
        <li>Sign in, find Mewgenics and show its files</li>
        <li>Download the save you play, such as steamcampaign01.sav</li>
        <li>
          <SaveFilePicker look="primary" />
        </li>
      </ol>
      <p className={styles.note}>Steam usually gets your latest save when you close the game.</p>
    </div>
  );
}
