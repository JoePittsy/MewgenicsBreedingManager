import type { ScoreView } from '../storage/scoreView';
import { changeSetting, useSettingsStore } from './settingsStore';

export function changeScoreView(change: Partial<ScoreView>): void {
  changeSetting('scoreView', { ...useSettingsStore.getState().scoreView, ...change });
}
