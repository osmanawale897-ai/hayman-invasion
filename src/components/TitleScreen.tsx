import { useState } from 'react';
import { Volume2, VolumeX, Shield, Crosshair, Zap } from 'lucide-react';
import type { BastionRecords, DifficultyMode } from '../types/game';

interface TitleScreenProps {
  difficulty: DifficultyMode;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onStartGame: () => void;
  records: BastionRecords;
  muted: boolean;
  onToggleMute: () => void;
}

const DIFFICULTIES: Array<{
  id: DifficultyMode;
  label: string;
  detail: string;
}> = [
  {
    id: 'standard',
    label: 'Standard',
    detail: 'Balanced waves · 200 Wall HP',
  },
  {
    id: 'veteran',
    label: 'Veteran',
    detail: 'Faster enemies · 160 Wall HP',
  },
  {
    id: 'endless',
    label: 'Endless',
    detail: 'Bonus starting scrap · Escalating siege',
  },
];

export function TitleScreen({
  difficulty,
  onSelectDifficulty,
  onStartGame,
  records,
  muted,
  onToggleMute,
}: TitleScreenProps) {
  const [sceneFailed, setSceneFailed] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8 border-b border-slate-800/80">
        <div className="flex items-center gap-3 shrink-0">
          {!emblemFailed ? (
            <img
              src="/src/assets/images/bastion_commander_emblem_1797529850921.jpg"
              alt="Ironline Bastion emblem"
              referrerPolicy="no-referrer"
              onError={() => setEmblemFailed(true)}
              className="w-8 h-8 rounded-md object-cover border border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-amber-400">
              <Shield className="w-4 h-4" />
            </div>
          )}
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Ironline Bastion
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-3 text-xs text-slate-400 tabular-nums">
          <span>Best Score: {records.bestScore.toLocaleString()}</span>
          <span aria-hidden="true">·</span>
          <span>Highest Wave: {records.highestWave}</span>
          <span aria-hidden="true">·</span>
          <span>Total Defeated: {records.totalKills.toLocaleString()}</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{muted ? 'Unmute Audio' : 'Mute Audio'}</span>
        </button>
      </header>

      {/* Main Split Showcase */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center space-y-8">
          <div className="space-y-4">
            <p className="text-sm font-medium text-amber-400">
              2D Tactical Perimeter Defense
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
              Hold the trench line against relentless iron waves.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-xl">
              Pilot a rail-mounted heavy turret across the perimeter. Switch between autocannon,
              piercing railgun, and scatter flak, dodge incoming artillery rings, and spend
              salvaged scrap on flanking sentries and wall armor.
            </p>
          </div>

          {/* Difficulty selector */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-400">
              Select Difficulty
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DIFFICULTIES.map((mode) => {
                const active = difficulty === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectDifficulty(mode.id)}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'bg-slate-800 border-amber-500 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="text-sm font-semibold">{mode.label}</div>
                    <div className="text-xs text-slate-400 mt-1">{mode.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary CTA + Quick Controls */}
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={onStartGame}
              className="px-7 py-3.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Start Game
            </button>
            <div className="text-xs text-slate-400 leading-relaxed">
              <div>Move: WASD or Arrow Keys · Aim &amp; Fire: Mouse</div>
              <div>Weapons: 1 / 2 / 3 · Mortar Strike: Space or Right-Click</div>
            </div>
          </div>
        </section>

        {/* Visual Showcase */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
          <div className="relative flex-1 min-h-[280px] bg-slate-900">
            {!sceneFailed ? (
              <img
                src="/src/assets/images/bastion_title_scene_1797529850242.jpg"
                alt="Top-down tactical view of Ironline Bastion twin turret defending a fortified perimeter"
                referrerPolicy="no-referrer"
                onError={() => setSceneFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-center">
                <Crosshair className="w-12 h-12 text-amber-400 mb-3" />
                <div className="font-display text-lg font-semibold text-white">
                  Ironline Bastion Perimeter
                </div>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Fortified rail turret, twin flanking sentries, and heavy mortar defense.
                </p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/60 to-transparent" />
          </div>

          <div className="p-6 border-t border-slate-800 grid grid-cols-3 gap-6 bg-[#0F172A]">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span>3 Weapons</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Autocannon, Railgun, and Scatter Flak.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Mortar Blast</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Clear armored clusters on cooldown.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Wave Armory</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Deploy auto-sentries and reinforce walls.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
