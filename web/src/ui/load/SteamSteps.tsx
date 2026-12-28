import { useIsTouch } from '../../state/screen';
import { LinkButton } from '../shared/Button';
import { PasteLinkButton } from './PasteLinkButton';
import styles from './Steps.module.css';

/** The player's own Mewgenics files on Steam. It asks them to sign in first if they need to. */
const STEAM_SAVES = 'https://store.steampowered.com/account/remotestorageapp/?appid=686060';

/** How to get a save onto a device that the game isn't played on. Steam only lets a game's own makers do this for the player. */
export function SteamSteps() {
  const isTouch = useIsTouch();
  return (
    <>
      <ol className={styles.steps}>
        <li>
          <LinkButton href={STEAM_SAVES}>Open your Steam saves</LinkButton>
        </li>
        <li>{isTouch ? 'Press and hold' : 'Right-click'} Download on the newest save, then copy the link</li>
        <li>
          <PasteLinkButton />
        </li>
      </ol>
      <p data-tone="quiet">Links run out fast. Steam usually gets your save when you close the game.</p>
    </>
  );
}
