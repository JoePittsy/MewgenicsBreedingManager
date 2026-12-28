import { DEFAULT_PROFILE, type DetailedSetup, type ScoringProfile, type SimpleSetup } from '../core/scoring/setup';
import { changeSetting, useSettingsStore } from './settingsStore';

const { getState } = useSettingsStore;

function findProfile({ profiles, profileId }: { profiles: readonly ScoringProfile[]; profileId: string }): ScoringProfile {
  return profiles.find(({ id }) => id === profileId) ?? profiles[0] ?? DEFAULT_PROFILE;
}

/** The scoring profile in use. */
export function useProfile(): ScoringProfile {
  return useSettingsStore(findProfile);
}

export function chooseProfile(id: string): void {
  changeSetting('profileId', id);
}

/** Changes the profile in use. There is nothing to save by hand, as every change is kept. */
export function changeProfile(change: Partial<Omit<ScoringProfile, 'id'>>): void {
  const current = findProfile(getState());
  const { profiles } = getState();
  const known = profiles.length > 0 ? profiles : [current];
  changeSetting('profiles', known.map((profile) => (profile.id === current.id ? { ...profile, ...change } : profile)));
}

export function changeDetailed(change: Partial<DetailedSetup>): void {
  changeProfile({ detailed: { ...findProfile(getState()).detailed, ...change } });
}

export function changeSimple(change: Partial<SimpleSetup>): void {
  changeProfile({ simple: { ...findProfile(getState()).simple, ...change } });
}

/** Adds a copy of the profile in use, and switches to it. */
export function copyProfile(): void {
  const current = findProfile(getState());
  const copy = { ...current, id: crypto.randomUUID(), name: `${current.name} copy` };
  changeSetting('profiles', [...getState().profiles, copy]);
  chooseProfile(copy.id);
}

/** Deletes the profile in use, unless it is the only one. */
export function deleteProfile(): void {
  const { profiles } = getState();
  const { id } = findProfile(getState());
  if (profiles.length > 1) changeSetting('profiles', profiles.filter((profile) => profile.id !== id));
}

/** Adds profiles, or replaces the ones that already exist. */
export function addProfiles(added: readonly ScoringProfile[]): void {
  const profiles = new Map([...getState().profiles, ...added].map((profile) => [profile.id, profile]));
  changeSetting('profiles', [...profiles.values()]);
}
