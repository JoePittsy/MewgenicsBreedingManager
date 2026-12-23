import { showRecommendations } from '../../state/viewStore';
import { Button } from '../shared/Button';
import page from '../shared/Page.module.css';

export function NobodyOut() {
  return (
    <div className={page.page}>
      <h1>Nobody is out on an adventure</h1>
      <p className={page.hint}>This fills in when the game saves during one.</p>
      <div>
        <Button look="primary" onClick={() => showRecommendations('adventure')}>
          See who to send
        </Button>
      </div>
    </div>
  );
}
