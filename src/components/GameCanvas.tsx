import { useEffect, useRef } from 'react';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BastionEngine,
} from '../game/BastionEngine';
import type { GameState } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface GameCanvasProps {
  engine: BastionEngine;
  gameState: GameState;
}

export function GameCanvas({ engine, gameState }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>(gameState);

  useEffect(() => {
    stateRef.current = gameState;
    if (gameState !== 'PLAYING') {
      engine.clearInputs();
    }
  }, [gameState, engine]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (stateRef.current === 'PLAYING') {
        engine.update(dt);
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = ARENA_WIDTH * dpr;
      const targetH = ARENA_HEIGHT * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      engine.render(ctx);
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [engine]);

  const mapPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    engine.setPointer(x, y);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={(e) => mapPointer(e.clientX, e.clientY)}
      onPointerDown={(e) => {
        soundEngine.unlock();
        mapPointer(e.clientX, e.clientY);
        if (stateRef.current !== 'PLAYING') return;
        if (e.button === 2) {
          engine.triggerMortar();
        } else {
          engine.setPointerDown(true);
        }
      }}
      onPointerUp={() => engine.setPointerDown(false)}
      onPointerLeave={() => engine.setPointerDown(false)}
      onContextMenu={(e) => {
        e.preventDefault();
        if (stateRef.current === 'PLAYING') {
          engine.triggerMortar();
        }
      }}
      className="block w-full h-full cursor-crosshair select-none touch-none rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl"
      style={{ aspectRatio: `${ARENA_WIDTH} / ${ARENA_HEIGHT}` }}
    />
  );
}
