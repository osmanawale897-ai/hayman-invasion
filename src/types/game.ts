export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type DifficultyMode = 'standard' | 'veteran' | 'endless';

export type WeaponId = 'autocannon' | 'railgun' | 'flak';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  keyHint: string;
  description: string;
  fireIntervalMs: number;
  damage: number;
  speed: number;
  spreadRad: number;
  pellets: number;
  pierce: number;
  color: string;
}

export interface UpgradeState {
  firepower: number;
  fortification: number;
  sentries: number;
  mortar: number;
}

export interface UpgradeOption {
  key: keyof UpgradeState;
  title: string;
  summary: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
}

export interface HudSnapshot {
  score: number;
  bestScore: number;
  scrap: number;
  wave: number;
  enemiesRemaining: number;
  wallHp: number;
  maxWallHp: number;
  combo: number;
  activeWeapon: WeaponId;
  mortarReady: boolean;
  mortarCooldownRatio: number; // 0 = ready, 1 = full cooldown
  enemiesDefeated: number;
  shotsFired: number;
  shotsHit: number;
  lastWaveScrapEarned: number;
  lastWaveBonus: number;
  activeBoss: BossHudInfo | null;
}

export interface BastionRecords {
  bestScore: number;
  highestWave: number;
  totalKills: number;
  muted: boolean;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  autocannon: {
    id: 'autocannon',
    name: 'Twin Autocannon',
    keyHint: '1',
    description: 'Rapid twin-linked rounds for steady perimeter suppression.',
    fireIntervalMs: 135,
    damage: 20,
    speed: 980,
    spreadRad: 0.04,
    pellets: 1,
    pierce: 1,
    color: '#F59E0B',
  },
  railgun: {
    id: 'railgun',
    name: 'Piercing Railgun',
    keyHint: '2',
    description: 'High-velocity slug that punches straight through armored lines.',
    fireIntervalMs: 470,
    damage: 78,
    speed: 1580,
    spreadRad: 0.005,
    pellets: 1,
    pierce: 4,
    color: '#38BDF8',
  },
  flak: {
    id: 'flak',
    name: 'Scatter Flak',
    keyHint: '3',
    description: 'Wide 6-pellet shrapnel burst built to clear rushing swarms.',
    fireIntervalMs: 360,
    damage: 17,
    speed: 840,
    spreadRad: 0.34,
    pellets: 6,
    pierce: 1,
    color: '#FB923C',
  },
};

export const UPGRADE_CATALOG: UpgradeOption[] = [
  {
    key: 'firepower',
    title: 'Ordnance Calibration',
    summary: '+18% weapon damage and +10% fire rate across all barrels.',
    maxLevel: 6,
    baseCost: 45,
    costStep: 35,
  },
  {
    key: 'fortification',
    title: 'Reinforced Bulkhead',
    summary: 'Increases max wall integrity by +40 and repairs 50 HP immediately.',
    maxLevel: 6,
    baseCost: 40,
    costStep: 30,
  },
  {
    key: 'sentries',
    title: 'Flank Sentry Turrets',
    summary: 'Deploys and upgrades automated side turrets along the trench.',
    maxLevel: 4,
    baseCost: 65,
    costStep: 55,
  },
  {
    key: 'mortar',
    title: 'Siege Mortar Rig',
    summary: 'Reduces mortar cooldown by 1.2s and widens blast shockwave.',
    maxLevel: 5,
    baseCost: 55,
    costStep: 45,
  },
];

export function getUpgradeCost(option: UpgradeOption, currentLevel: number): number {
  return option.baseCost + currentLevel * option.costStep;
}
