import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { GameCanvas } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';
import { BastionEngine } from './game/BastionEngine';
import { loadRecords, saveRecords } from './game/storage';
import {
  type BastionRecords,
  type DifficultyMode,
  type GameState,
  type HudSnapshot,
  type UpgradeState,
  WEAPON_SPECS,
  type WeaponId,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  score: 0,
  bestScore: 0,
  scrap: 30,
  wave: 1,
  enemiesRemaining: 0,
  wallHp: 200,
  maxWallHp: 200,
  combo: 0,
  activeWeapon: 'autocannon',
  mortarReady: true,
  mortarCooldownRatio: 0,
  enemiesDefeated: 0,
  shotsFired: 0,
  shotsHit: 0,
  lastWaveScrapEarned: 0,
  lastWaveBonus: 0,
  activeBoss: null,
};

export default function App() {
  const [records, setRecords] = useState<BastionRecords>(() => {
    const loaded = loadRecords();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('standard');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: records.bestScore,
  }));
  const [upgrades, setUpgrades] = useState<UpgradeState>({
    firepower: 0,
    fortification: 0,
    sentries: 0,
    mortar: 0,
  });
  const [isNewBest, setIsNewBest] = useState(false);

  const recordsRef = useRef(records);
  recordsRef.current = records;

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const engineRef = useRef<BastionEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new BastionEngine(
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onWaveClear: (snapshot) => {
          setHud(snapshot);
          const cur = recordsRef.current;
          const nextRecords: BastionRecords = {
            ...cur,
            bestScore: Math.max(cur.bestScore, snapshot.score),
            highestWave: Math.max(cur.highestWave, snapshot.wave),
          };
          saveRecords(nextRecords);
          setRecords(nextRecords);
          setGameState('ROUND_SUMMARY');
        },
        onGameOver: (snapshot) => {
          setHud(snapshot);
          const cur = recordsRef.current;
          const beatBest = snapshot.score > cur.bestScore;
          setIsNewBest(beatBest);
          const nextRecords: BastionRecords = {
            ...cur,
            bestScore: Math.max(cur.bestScore, snapshot.score),
            highestWave: Math.max(cur.highestWave, snapshot.wave),
            totalKills: cur.totalKills + snapshot.enemiesDefeated,
          };
          saveRecords(nextRecords);
          setRecords(nextRecords);
          setGameState('GAME_OVER');
        },
      },
      records.bestScore
    );
  }

  const engine = engineRef.current;

  const handleToggleMute = useCallback(() => {
    setRecords((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      const next = { ...prev, muted: nextMuted };
      saveRecords(next);
      return next;
    });
  }, []);

  const handleStartGame = useCallback(() => {
    soundEngine.unlock();
    setIsNewBest(false);
    setUpgrades({ firepower: 0, fortification: 0, sentries: 0, mortar: 0 });
    engine.startNewRun(difficulty, recordsRef.current.bestScore);
    setHud(engine.getHudSnapshot());
    setGameState('PLAYING');
  }, [difficulty, engine]);

  const handleTogglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const handleSelectWeapon = useCallback(
    (weapon: WeaponId) => {
      engine.setWeapon(weapon);
      setHud(engine.getHudSnapshot());
    },
    [engine]
  );

  const handleBuyUpgrade = useCallback(
    (key: keyof UpgradeState, cost: number) => {
      if (engine.getScrap() < cost) return;
      engine.setScrap(engine.getScrap() - cost);
      engine.applyUpgrade(key);
      setUpgrades(engine.getUpgrades());
      setHud(engine.getHudSnapshot());
    },
    [engine]
  );

  const handleNextWave = useCallback(() => {
    engine.beginNextWave();
    setHud(engine.getHudSnapshot());
    setGameState('PLAYING');
  }, [engine]);

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (gameStateRef.current !== 'PLAYING') return;

      if (e.code === 'Digit1') {
        engine.setWeapon('autocannon');
      } else if (e.code === 'Digit2') {
        engine.setWeapon('railgun');
      } else if (e.code === 'Digit3') {
        engine.setWeapon('flak');
      } else if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        engine.triggerMortar();
      } else {
        engine.setKey(e.code, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    const onBlur = () => {
      engine.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engine, handleTogglePause]);

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        difficulty={difficulty}
        onSelectDifficulty={setDifficulty}
        onStartGame={handleStartGame}
        records={records}
        muted={records.muted}
        onToggleMute={handleToggleMute}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col items-center justify-center p-3 sm:p-5 gap-3">
      <div className="w-full max-w-[1160px] flex flex-col gap-3">
        <GameHud
          hud={hud}
          gameState={gameState}
          muted={records.muted}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
        />

        {/* Main Play Viewport */}
        <div className="relative w-full">
          <GameCanvas engine={engine} gameState={gameState} />

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div
              className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm rounded-xl p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="pause-title"
            >
              <div className="w-full max-w-sm bg-[#0F172A] border border-slate-800 rounded-xl p-6 text-center space-y-5 shadow-2xl">
                <div>
                  <h2 id="pause-title" className="font-display text-2xl font-bold text-white">
                    Game Paused
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    Wave {hud.wave} · Score {hud.score.toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold transition-colors"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleStartGame}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors"
                  >
                    Restart Run
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameState('TITLE_MENU')}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold transition-colors"
                  >
                    Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Arsenal & Tactical Controls Bar */}
        <div className="w-full bg-[#0F172A] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Weapon selector */}
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(WEAPON_SPECS) as WeaponId[]).map((id) => {
              const spec = WEAPON_SPECS[id];
              const active = hud.activeWeapon === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectWeapon(id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active
                      ? 'bg-slate-800 border-amber-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <span className="font-mono text-amber-400 mr-1.5">[{spec.keyHint}]</span>
                  <span>{spec.name}</span>
                </button>
              );
            })}
          </div>

          {/* Touch-friendly move + Mortar Trigger */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 md:hidden">
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={() => engine.setKey('ArrowLeft', true)}
                onPointerUp={() => engine.setKey('ArrowLeft', false)}
                onPointerLeave={() => engine.setKey('ArrowLeft', false)}
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-200 active:bg-slate-800"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={() => engine.setKey('ArrowRight', true)}
                onPointerUp={() => engine.setKey('ArrowRight', false)}
                onPointerLeave={() => engine.setKey('ArrowRight', false)}
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-200 active:bg-slate-800"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={!hud.mortarReady}
              onClick={() => engine.triggerMortar()}
              className={`relative overflow-hidden inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                hud.mortarReady
                  ? 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300'
                  : 'bg-slate-900 text-slate-400 border-slate-800 cursor-not-allowed'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>
                {hud.mortarReady
                  ? 'Mortar Strike [Space]'
                  : `Reloading (${Math.round((1 - hud.mortarCooldownRatio) * 100)}%)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {gameState === 'ROUND_SUMMARY' && (
        <UpgradeModal
          hud={hud}
          upgrades={upgrades}
          onBuyUpgrade={handleBuyUpgrade}
          onNextWave={handleNextWave}
        />
      )}

      {gameState === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          isNewBest={isNewBest}
          onPlayAgain={handleStartGame}
          onMainMenu={() => setGameState('TITLE_MENU')}
        />
      )}
    </div>
  );
}
