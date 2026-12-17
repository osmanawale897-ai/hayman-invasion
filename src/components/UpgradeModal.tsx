import {
  UPGRADE_CATALOG,
  type HudSnapshot,
  type UpgradeState,
  getUpgradeCost,
} from '../types/game';

interface UpgradeModalProps {
  hud: HudSnapshot;
  upgrades: UpgradeState;
  onBuyUpgrade: (key: keyof UpgradeState, cost: number) => void;
  onNextWave: () => void;
}

export function UpgradeModal({
  hud,
  upgrades,
  onBuyUpgrade,
  onNextWave,
}: UpgradeModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wave-summary-title"
    >
      <div className="w-full max-w-2xl bg-[#0F172A] border border-slate-800 rounded-xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2
              id="wave-summary-title"
              className="font-display text-2xl font-bold text-white"
            >
              Wave {hud.wave} Cleared
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 tabular-nums">
              Salvaged: {hud.lastWaveScrapEarned} Scrap · Integrity Bonus: +{hud.lastWaveBonus} Scrap
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400">Available Scrap</div>
            <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
              {hud.scrap}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {UPGRADE_CATALOG.map((option) => {
            const level = upgrades[option.key];
            const isMax = level >= option.maxLevel;
            const cost = getUpgradeCost(option, level);
            const canAfford = !isMax && hud.scrap >= cost;

            return (
              <div
                key={option.key}
                className="flex flex-col justify-between p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {option.title}
                    </h3>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      Lv {level}/{option.maxLevel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    {option.summary}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuyUpgrade(option.key, cost)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isMax
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : canAfford
                        ? 'bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-800/60 text-slate-500 cursor-not-allowed border border-slate-800'
                  }`}
                >
                  {isMax ? 'Max Level' : `Upgrade (${cost} Scrap)`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-800">
          <div className="text-xs text-slate-400 tabular-nums">
            Wall Integrity: {hud.wallHp}/{hud.maxWallHp} HP
          </div>
          <button
            type="button"
            onClick={onNextWave}
            className="px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Start Wave {hud.wave + 1}
          </button>
        </div>
      </div>
    </div>
  );
}
