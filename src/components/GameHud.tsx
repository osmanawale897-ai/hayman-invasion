import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { GameState, HudSnapshot } from '../types/game';

interface GameHudProps {
  hud: HudSnapshot;
  gameState: GameState;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

export function GameHud({
  hud,
  gameState,
  muted,
  onToggleMute,
  onTogglePause,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.wallHp / hud.maxWallHp) * 100)));
  const statusLabel = hpPct > 55 ? 'STABLE' : hpPct > 25 ? 'CAUTION' : 'CRITICAL';
  const barColor =
    hpPct > 55 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500';
  const statusTextColor =
    hpPct > 55 ? 'text-emerald-400' : hpPct > 25 ? 'text-amber-400' : 'text-red-400';

  return (
    <header className="w-full bg-[#0F172A] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-4">
      {/* Left: Wall Integrity */}
      <div className="flex items-center gap-4 min-w-[230px]">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-semibold text-slate-200 tabular-nums">
              Wall HP: {hud.wallHp}/{hud.maxWallHp}
            </span>
            <span className={`font-mono font-semibold ${statusTextColor}`}>
              {statusLabel}
            </span>
          </div>
          <div className="w-48 sm:w-56 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-transform duration-150 origin-left ${barColor}`}
              style={{ transform: `scaleX(${hpPct / 100})` }}
            />
          </div>
        </div>
      </div>

      {/* Center: Clean unboxed metadata + Boss Bar if active */}
      <div className="flex flex-col items-center gap-1">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-300 font-mono tabular-nums">
          <span className="font-semibold text-white">Wave {hud.wave}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>Hostiles: {hud.enemiesRemaining}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-amber-400 font-semibold">
            Scrap: {hud.scrap}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>Score: {hud.score.toLocaleString()}</span>
          {hud.combo >= 3 && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-emerald-400 font-semibold">{hud.combo}x Combo</span>
            </>
          )}
        </div>

        {hud.activeBoss && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-red-400 whitespace-nowrap">
              {hud.activeBoss.name}
            </span>
            <div className="w-36 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-red-500 origin-left"
                style={{
                  transform: `scaleX(${Math.max(
                    0,
                    hud.activeBoss.hp / hud.activeBoss.maxHp
                  )})`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Right: Audio & Pause controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex items-center gap-2 px-3.5 h-10 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 hover:text-white hover:border-slate-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {gameState === 'PAUSED' ? (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
