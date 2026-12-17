import type { HudSnapshot } from '../types/game';

interface GameOverModalProps {
  hud: HudSnapshot;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  hud,
  isNewBest,
  onPlayAgain,
  onMainMenu,
}: GameOverModalProps) {
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
    >
      <div className="w-full max-w-md bg-[#0F172A] border border-slate-800 rounded-xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-red-400">Perimeter Breached</p>
          <h2 id="game-over-title" className="font-display text-3xl font-bold text-white">
            Bastion Fallen
          </h2>
          {isNewBest && (
            <p className="text-xs font-semibold text-amber-400">
              New High Score Recorded
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-800 tabular-nums">
          <div>
            <div className="text-xs text-slate-400">Final Score</div>
            <div className="font-mono text-2xl font-bold text-white mt-0.5">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Best Score</div>
            <div className="font-mono text-2xl font-bold text-amber-400 mt-0.5">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Wave Reached</div>
            <div className="font-mono text-lg font-semibold text-slate-200 mt-0.5">
              Wave {hud.wave}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Hostiles Defeated</div>
            <div className="font-mono text-lg font-semibold text-slate-200 mt-0.5">
              {hud.enemiesDefeated} ({accuracy}% Acc)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
