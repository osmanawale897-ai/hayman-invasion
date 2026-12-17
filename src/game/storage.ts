import type { BastionRecords } from '../types/game';

const STORAGE_KEY = 'ironline_bastion_records_v1';

const DEFAULT_RECORDS: BastionRecords = {
  bestScore: 0,
  highestWave: 0,
  totalKills: 0,
  muted: false,
};

export function loadRecords(): BastionRecords {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS };
    const parsed = JSON.parse(raw) as Partial<BastionRecords>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      highestWave: typeof parsed.highestWave === 'number' ? parsed.highestWave : 0,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function saveRecords(records: BastionRecords): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota or private mode failures
  }
}
