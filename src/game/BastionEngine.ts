import { soundEngine } from '../audio/soundEngine';
import {
  DifficultyMode,
  HudSnapshot,
  UpgradeState,
  WEAPON_SPECS,
  WeaponId,
} from '../types/game';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const WALL_Y = 572;
export const TRENCH_MIN_Y = 608;
export const TRENCH_MAX_Y = 676;
export const TRENCH_MIN_X = 72;
export const TRENCH_MAX_X = ARENA_WIDTH - 72;

type EnemyKind = 'skirmisher' | 'shieldbearer' | 'sapper' | 'artillery' | 'boss';

interface Enemy {
  id: number;
  kind: EnemyKind;
  name?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  scrapValue: number;
  scoreValue: number;
  wallDamage: number;
  hitFlash: number;
  phase: number;
  attackTimer: number;
  targetY: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  pierceLeft: number;
  hitIds: Set<number>;
  radius: number;
  color: string;
  fromSentry?: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface PlayerMortar {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  blastRadius: number;
  damage: number;
}

interface EnemyStrike {
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  damage: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'smoke' | 'casing' | 'ring';
}

interface ScorchMark {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface SentryTurret {
  x: number;
  y: number;
  angle: number;
  cooldown: number;
  muzzleFlash: number;
}

interface SpawnQueueItem {
  kind: EnemyKind;
  delay: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onWaveClear: (hud: HudSnapshot) => void;
  onGameOver: (hud: HudSnapshot) => void;
}

export class BastionEngine {
  private callbacks: EngineCallbacks;
  private difficulty: DifficultyMode = 'standard';

  // Player state
  private playerX = ARENA_WIDTH / 2;
  private playerY = 640;
  private playerAngle = -Math.PI / 2;
  private recoilOffset = 0;
  private muzzleFlash = 0;
  private activeWeapon: WeaponId = 'autocannon';
  private fireCooldownMs = 0;

  // Mortar ability
  private mortarCooldownMs = 0;
  private mortarMaxCooldownMs = 6500;

  // Wall & progression
  private wallHp = 200;
  private maxWallHp = 200;
  private wallHitFlash = 0;
  private score = 0;
  private bestScore = 0;
  private scrap = 0;
  private wave = 1;
  private combo = 0;
  private comboTimer = 0;
  private enemiesDefeated = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private lastWaveScrapEarned = 0;
  private lastWaveBonus = 0;
  private waveScrapTracker = 0;

  private upgrades: UpgradeState = {
    firepower: 0,
    fortification: 0,
    sentries: 0,
    mortar: 0,
  };

  // Entities
  private nextEnemyId = 1;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private playerMortars: PlayerMortar[] = [];
  private enemyStrikes: EnemyStrike[] = [];
  private particles: Particle[] = [];
  private scorches: ScorchMark[] = [];
  private floatingTexts: FloatingText[] = [];
  private sentries: SentryTurret[] = [];
  private spawnQueue: SpawnQueueItem[] = [];
  private spawnTimer = 0;
  private waveActive = false;

  // Camera shake
  private shakeIntensity = 0;

  // Input state
  private keys = new Set<string>();
  private pointerX = ARENA_WIDTH / 2;
  private pointerY = 260;
  private pointerDown = false;

  private hudSyncTimer = 0;

  constructor(callbacks: EngineCallbacks, initialBestScore: number) {
    this.callbacks = callbacks;
    this.bestScore = initialBestScore;
    this.rebuildSentries();
  }

  public startNewRun(difficulty: DifficultyMode, bestScore: number): void {
    this.difficulty = difficulty;
    this.bestScore = bestScore;
    this.playerX = ARENA_WIDTH / 2;
    this.playerY = 640;
    this.playerAngle = -Math.PI / 2;
    this.activeWeapon = 'autocannon';
    this.fireCooldownMs = 0;
    this.mortarCooldownMs = 0;
    this.upgrades = { firepower: 0, fortification: 0, sentries: 0, mortar: 0 };
    this.maxWallHp = difficulty === 'veteran' ? 160 : 200;
    this.wallHp = this.maxWallHp;
    this.wallHitFlash = 0;
    this.score = 0;
    this.scrap = difficulty === 'endless' ? 60 : 30;
    this.wave = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.enemiesDefeated = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.lastWaveScrapEarned = 0;
    this.lastWaveBonus = 0;
    this.enemies = [];
    this.projectiles = [];
    this.playerMortars = [];
    this.enemyStrikes = [];
    this.particles = [];
    this.scorches = [];
    this.floatingTexts = [];
    this.shakeIntensity = 0;
    this.rebuildSentries();
    this.beginWave(1);
  }

  public beginNextWave(): void {
    this.wave += 1;
    this.beginWave(this.wave);
  }

  private beginWave(waveNum: number): void {
    this.waveActive = true;
    this.waveScrapTracker = 0;
    this.projectiles = [];
    this.enemyStrikes = [];
    this.spawnQueue = this.buildWaveQueue(waveNum);
    this.spawnTimer = 0.45;
    this.emitHud();
  }

  private buildWaveQueue(waveNum: number): SpawnQueueItem[] {
    const queue: SpawnQueueItem[] = [];
    const diffMult =
      this.difficulty === 'veteran' ? 1.25 : this.difficulty === 'endless' ? 1.15 : 1.0;
    const totalCount = Math.round((7 + waveNum * 3.4) * diffMult);

    const baseInterval = Math.max(0.28, 1.08 - waveNum * 0.055);

    if (waveNum % 5 === 0) {
      queue.push({ kind: 'boss', delay: 1.0 });
    }

    for (let i = 0; i < totalCount; i++) {
      const roll = Math.random();
      let kind: EnemyKind = 'skirmisher';
      if (waveNum >= 4 && roll > 0.84) {
        kind = 'artillery';
      } else if (waveNum >= 3 && roll > 0.66) {
        kind = 'sapper';
      } else if (waveNum >= 2 && roll > 0.45) {
        kind = 'shieldbearer';
      }
      queue.push({
        kind,
        delay: baseInterval * (0.65 + Math.random() * 0.75),
      });
    }

    return queue;
  }

  public applyUpgrade(key: keyof UpgradeState): void {
    this.upgrades[key] += 1;
    if (key === 'fortification') {
      this.maxWallHp += 40;
      this.wallHp = Math.min(this.maxWallHp, this.wallHp + 50);
    } else if (key === 'sentries') {
      this.rebuildSentries();
    } else if (key === 'mortar') {
      this.mortarMaxCooldownMs = Math.max(2200, 6500 - this.upgrades.mortar * 950);
    }
    soundEngine.playUpgrade();
    this.emitHud();
  }

  public getUpgrades(): UpgradeState {
    return { ...this.upgrades };
  }

  public setScrap(value: number): void {
    this.scrap = value;
    this.emitHud();
  }

  public getScrap(): number {
    return this.scrap;
  }

  public setWeapon(weapon: WeaponId): void {
    if (this.activeWeapon !== weapon) {
      this.activeWeapon = weapon;
      this.emitHud();
    }
  }

  public setKey(code: string, pressed: boolean): void {
    if (pressed) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  public clearInputs(): void {
    this.keys.clear();
    this.pointerDown = false;
  }

  public setPointer(x: number, y: number): void {
    this.pointerX = Math.max(0, Math.min(ARENA_WIDTH, x));
    this.pointerY = Math.max(0, Math.min(ARENA_HEIGHT, y));
  }

  public setPointerDown(down: boolean): void {
    this.pointerDown = down;
  }

  public triggerMortar(): void {
    if (!this.waveActive || this.mortarCooldownMs > 0) return;
    const targetX = Math.max(60, Math.min(ARENA_WIDTH - 60, this.pointerX));
    const targetY = Math.max(60, Math.min(WALL_Y - 24, this.pointerY));
    const level = this.upgrades.mortar;
    this.playerMortars.push({
      startX: this.playerX,
      startY: this.playerY,
      targetX,
      targetY,
      progress: 0,
      duration: 0.56,
      blastRadius: 112 + level * 20,
      damage: Math.round(135 * (1 + level * 0.22)),
    });
    this.mortarCooldownMs = this.mortarMaxCooldownMs;
    this.recoilOffset = 8;
    soundEngine.playExplosion(false);
    this.emitHud();
  }

  private rebuildSentries(): void {
    const level = this.upgrades.sentries;
    const positions: number[] = [];
    if (level >= 1) positions.push(140, ARENA_WIDTH - 140);
    if (level >= 3) positions.push(410, ARENA_WIDTH - 410);
    this.sentries = positions.map((x) => ({
      x,
      y: WALL_Y + 14,
      angle: -Math.PI / 2,
      cooldown: Math.random() * 0.3,
      muzzleFlash: 0,
    }));
  }

  public update(dtSec: number): void {
    const dt = Math.min(dtSec, 0.05);
    if (!this.waveActive) return;

    // 1. Player movement along trench
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      const speed = 345;
      this.playerX = Math.max(
        TRENCH_MIN_X,
        Math.min(TRENCH_MAX_X, this.playerX + (moveX / len) * speed * dt)
      );
      this.playerY = Math.max(
        TRENCH_MIN_Y,
        Math.min(TRENCH_MAX_Y, this.playerY + (moveY / len) * (speed * 0.68) * dt)
      );
    }

    this.playerAngle = Math.atan2(
      this.pointerY - this.playerY,
      this.pointerX - this.playerX
    );

    // Decay timers
    this.recoilOffset = Math.max(0, this.recoilOffset - dt * 36);
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 9);
    this.wallHitFlash = Math.max(0, this.wallHitFlash - dt * 4);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    if (this.mortarCooldownMs > 0) {
      this.mortarCooldownMs = Math.max(0, this.mortarCooldownMs - dt * 1000);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // 2. Player firing
    if (this.fireCooldownMs > 0) {
      this.fireCooldownMs -= dt * 1000;
    }
    if (this.pointerDown && this.fireCooldownMs <= 0) {
      this.firePlayerWeapon();
    }

    // 3. Spawning
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.kind);
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : 0;
      }
    }

    // 4. Sentries
    this.updateSentries(dt);

    // 5. Player Mortars
    this.updatePlayerMortars(dt);

    // 6. Enemy Artillery Strikes
    this.updateEnemyStrikes(dt);

    // 7. Projectiles
    this.updateProjectiles(dt);

    // 8. Enemies
    this.updateEnemies(dt);

    // 9. Particles & floating text
    this.updateEffects(dt);

    // 10. Check Game Over or Wave Clear
    if (this.wallHp <= 0) {
      this.wallHp = 0;
      this.waveActive = false;
      soundEngine.playGameOver();
      const snapshot = this.getHudSnapshot();
      this.callbacks.onGameOver(snapshot);
      return;
    }

    if (
      this.spawnQueue.length === 0 &&
      this.enemies.length === 0 &&
      this.playerMortars.length === 0
    ) {
      this.waveActive = false;
      const wallRatio = this.wallHp / this.maxWallHp;
      const waveBonus = Math.round((20 + this.wave * 8) * (0.5 + wallRatio * 0.5));
      this.scrap += waveBonus;
      this.score += waveBonus * 5;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }
      this.lastWaveScrapEarned = this.waveScrapTracker;
      this.lastWaveBonus = waveBonus;
      soundEngine.playWaveClear();
      this.callbacks.onWaveClear(this.getHudSnapshot());
      return;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private firePlayerWeapon(): void {
    const spec = WEAPON_SPECS[this.activeWeapon];
    const fireRateMult = 1 + this.upgrades.firepower * 0.1;
    const damageMult = 1 + this.upgrades.firepower * 0.18;

    this.fireCooldownMs = spec.fireIntervalMs / fireRateMult;
    this.recoilOffset = this.activeWeapon === 'railgun' ? 7 : 4;
    this.muzzleFlash = 1;
    this.shotsFired += 1;

    const muzzleDist = 26;
    const startX = this.playerX + Math.cos(this.playerAngle) * muzzleDist;
    const startY = this.playerY + Math.sin(this.playerAngle) * muzzleDist;

    for (let i = 0; i < spec.pellets; i++) {
      const offset = (Math.random() - 0.5) * spec.spreadRad;
      const angle = this.playerAngle + offset;
      this.projectiles.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * spec.speed,
        vy: Math.sin(angle) * spec.speed,
        damage: Math.round(spec.damage * damageMult),
        pierceLeft: spec.pierce,
        hitIds: new Set<number>(),
        radius: this.activeWeapon === 'railgun' ? 5 : 3.5,
        color: spec.color,
        trail: [{ x: startX, y: startY }],
      });
    }

    // Shell casing particle
    const ejectAngle = this.playerAngle + Math.PI * 0.6 + (Math.random() - 0.5) * 0.3;
    this.particles.push({
      x: this.playerX,
      y: this.playerY,
      vx: Math.cos(ejectAngle) * (70 + Math.random() * 45),
      vy: Math.sin(ejectAngle) * (70 + Math.random() * 45),
      size: 3,
      life: 0.45,
      maxLife: 0.45,
      color: '#D97706',
      kind: 'casing',
    });

    if (this.activeWeapon === 'railgun') {
      this.shakeIntensity = Math.max(this.shakeIntensity, 3.5);
    }

    soundEngine.playShoot(this.activeWeapon);
  }

  private spawnEnemy(kind: EnemyKind): void {
    const waveScale = 1 + (this.wave - 1) * 0.16;
    const diffScale =
      this.difficulty === 'veteran' ? 1.25 : this.difficulty === 'endless' ? 1.15 : 1.0;
    const mult = waveScale * diffScale;

    const x = 68 + Math.random() * (ARENA_WIDTH - 136);
    const y = -36;

    if (kind === 'skirmisher') {
      const hp = Math.round(36 * mult);
      this.enemies.push({
        id: this.nextEnemyId++,
        kind,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 15,
        hp,
        maxHp: hp,
        speed: 88 + Math.min(48, this.wave * 3.5),
        scrapValue: 7,
        scoreValue: 25,
        wallDamage: 12,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        attackTimer: 0,
        targetY: WALL_Y - 12,
      });
    } else if (kind === 'shieldbearer') {
      const hp = Math.round(125 * mult);
      this.enemies.push({
        id: this.nextEnemyId++,
        kind,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 21,
        hp,
        maxHp: hp,
        speed: 48 + Math.min(20, this.wave * 1.5),
        scrapValue: 14,
        scoreValue: 55,
        wallDamage: 24,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        attackTimer: 0,
        targetY: WALL_Y - 18,
      });
    } else if (kind === 'sapper') {
      const hp = Math.round(28 * mult);
      this.enemies.push({
        id: this.nextEnemyId++,
        kind,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 14,
        hp,
        maxHp: hp,
        speed: 132 + Math.min(55, this.wave * 4),
        scrapValue: 10,
        scoreValue: 40,
        wallDamage: 32,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        attackTimer: 0,
        targetY: WALL_Y - 10,
      });
    } else if (kind === 'artillery') {
      const hp = Math.round(85 * mult);
      this.enemies.push({
        id: this.nextEnemyId++,
        kind,
        x: 110 + Math.random() * (ARENA_WIDTH - 220),
        y,
        vx: 0,
        vy: 0,
        radius: 19,
        hp,
        maxHp: hp,
        speed: 54,
        scrapValue: 16,
        scoreValue: 70,
        wallDamage: 18,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        attackTimer: 2.0 + Math.random() * 1.2,
        targetY: 130 + Math.random() * 130,
      });
    } else {
      // Boss Dreadnought
      const hp = Math.round(680 * mult);
      this.enemies.push({
        id: this.nextEnemyId++,
        kind: 'boss',
        name: `Ironclad Dreadnought Mk.${Math.max(1, Math.floor(this.wave / 5))}`,
        x: ARENA_WIDTH / 2,
        y: -60,
        vx: 0,
        vy: 0,
        radius: 40,
        hp,
        maxHp: hp,
        speed: 34,
        scrapValue: 65,
        scoreValue: 350,
        wallDamage: 65,
        hitFlash: 0,
        phase: 0,
        attackTimer: 2.2,
        targetY: 155,
      });
    }
  }

  private updateSentries(dt: number): void {
    const level = this.upgrades.sentries;
    if (level <= 0 || this.sentries.length === 0) return;
    const fireInterval = Math.max(0.24, 0.56 - (level - 1) * 0.09);
    const dmg = 14 + (level - 1) * 6;

    for (const sentry of this.sentries) {
      sentry.muzzleFlash = Math.max(0, sentry.muzzleFlash - dt * 10);
      sentry.cooldown -= dt;
      if (this.enemies.length === 0) continue;

      // Nearest enemy
      let closest: Enemy | null = null;
      let minDist = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - sentry.x, e.y - sentry.y);
        if (d < minDist) {
          minDist = d;
          closest = e;
        }
      }
      if (!closest || minDist > 640) continue;

      sentry.angle = Math.atan2(closest.y - sentry.y, closest.x - sentry.x);
      if (sentry.cooldown <= 0) {
        sentry.cooldown = fireInterval;
        sentry.muzzleFlash = 1;
        const speed = 900;
        const sx = sentry.x + Math.cos(sentry.angle) * 16;
        const sy = sentry.y + Math.sin(sentry.angle) * 16;
        this.projectiles.push({
          x: sx,
          y: sy,
          vx: Math.cos(sentry.angle) * speed,
          vy: Math.sin(sentry.angle) * speed,
          damage: dmg,
          pierceLeft: 1,
          hitIds: new Set<number>(),
          radius: 3,
          color: '#34D399',
          fromSentry: true,
          trail: [{ x: sx, y: sy }],
        });
      }
    }
  }

  private updatePlayerMortars(dt: number): void {
    for (let i = this.playerMortars.length - 1; i >= 0; i--) {
      const m = this.playerMortars[i];
      m.progress += dt / m.duration;
      if (m.progress >= 1) {
        this.detonateExplosion(m.targetX, m.targetY, m.blastRadius, m.damage, '#F59E0B');
        this.playerMortars.splice(i, 1);
      }
    }
  }

  private updateEnemyStrikes(dt: number): void {
    for (let i = this.enemyStrikes.length - 1; i >= 0; i--) {
      const s = this.enemyStrikes[i];
      s.timer -= dt;
      if (s.timer <= 0) {
        const distToPlayer = Math.hypot(this.playerX - s.x, this.playerY - s.y);
        if (distToPlayer <= s.radius + 12) {
          this.damageWall(s.damage);
          this.addFloatingText(this.playerX, this.playerY - 26, `-${s.damage} HIT`, '#EF4444', 1.15);
        } else {
          this.addFloatingText(s.x, s.y - 16, 'DODGED', '#10B981', 0.9);
        }
        this.spawnExplosionParticles(s.x, s.y, s.radius * 0.8, '#EF4444');
        soundEngine.playExplosion(false);
        this.enemyStrikes.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 5) p.trail.shift();

      if (p.x < -40 || p.x > ARENA_WIDTH + 40 || p.y < -60 || p.y > ARENA_HEIGHT + 40) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let removed = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        if (p.hitIds.has(e.id)) continue;

        const dist = Math.hypot(p.x - e.x, p.y - e.y);
        if (dist <= e.radius + p.radius) {
          p.hitIds.add(e.id);
          if (!p.fromSentry) {
            this.shotsHit += 1;
          }

          let dmg = p.damage;
          const isArmored = e.kind === 'shieldbearer' && p.pierceLeft === 1;
          if (isArmored && !p.fromSentry && this.activeWeapon !== 'railgun') {
            dmg = Math.max(4, Math.round(dmg * 0.48));
          }

          this.damageEnemy(e, dmg, isArmored);
          p.pierceLeft -= 1;

          // Impact sparks
          for (let k = 0; k < 4; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * 140;
            this.particles.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 2.2,
              life: 0.22,
              maxLife: 0.22,
              color: isArmored ? '#94A3B8' : p.color,
              kind: 'spark',
            });
          }

          if (p.pierceLeft <= 0) {
            this.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }

      if (removed) continue;
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      e.phase += dt * 3.2;

      if (e.kind === 'artillery') {
        if (e.y < e.targetY) {
          e.y += e.speed * dt;
        } else {
          e.x += Math.sin(e.phase * 0.4) * 26 * dt;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = Math.max(2.3, 3.6 - this.wave * 0.08);
            this.enemyStrikes.push({
              x: Math.max(70, Math.min(ARENA_WIDTH - 70, this.playerX + (Math.random() - 0.5) * 60)),
              y: Math.max(TRENCH_MIN_Y, Math.min(TRENCH_MAX_Y, this.playerY)),
              radius: 56,
              timer: 1.45,
              duration: 1.45,
              damage: e.wallDamage,
            });
          }
        }
      } else if (e.kind === 'boss') {
        if (e.y < e.targetY) {
          e.y += e.speed * dt;
        } else {
          e.x = ARENA_WIDTH / 2 + Math.sin(e.phase * 0.35) * 320;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = 2.6;
            // Twin barrage + summon
            this.enemyStrikes.push({
              x: Math.max(80, Math.min(ARENA_WIDTH - 80, this.playerX)),
              y: this.playerY,
              radius: 64,
              timer: 1.35,
              duration: 1.35,
              damage: 24,
            });
            if (this.enemies.length < 10) {
              this.spawnQueue.unshift({ kind: 'skirmisher', delay: 0.25 });
            }
          }
        }
      } else {
        // Advancing enemies
        const sway =
          e.kind === 'skirmisher'
            ? Math.sin(e.phase) * 48
            : e.kind === 'sapper'
              ? Math.sin(e.phase * 1.8) * 75
              : 0;
        e.x = Math.max(36, Math.min(ARENA_WIDTH - 36, e.x + sway * dt));
        e.y += e.speed * dt;

        if (e.y >= e.targetY) {
          this.damageWall(e.wallDamage);
          this.spawnExplosionParticles(e.x, WALL_Y, 45, '#EF4444');
          this.addFloatingText(e.x, WALL_Y - 12, `-${e.wallDamage}`, '#EF4444', 1.15);
          this.enemies.splice(i, 1);
          continue;
        }
      }
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, armored: boolean): void {
    enemy.hp -= amount;
    enemy.hitFlash = 1;
    soundEngine.playHit(armored);

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
      }
      this.handleEnemyKilled(enemy);
    } else if (amount >= 40) {
      this.addFloatingText(enemy.x, enemy.y - enemy.radius, `${amount}`, '#F8FAFC', 0.95);
    }
  }

  private handleEnemyKilled(enemy: Enemy): void {
    this.combo += 1;
    this.comboTimer = 3.2;
    this.enemiesDefeated += 1;

    const comboMult = 1 + Math.min(1.5, Math.floor(this.combo / 4) * 0.25);
    const gainedScore = Math.round(enemy.scoreValue * comboMult);
    this.score += gainedScore;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }

    this.scrap += enemy.scrapValue;
    this.waveScrapTracker += enemy.scrapValue;

    soundEngine.playKill(this.combo);
    this.spawnExplosionParticles(
      enemy.x,
      enemy.y,
      enemy.kind === 'boss' ? 95 : 34,
      enemy.kind === 'sapper' ? '#FB923C' : '#F59E0B'
    );

    if (enemy.kind === 'boss') {
      this.shakeIntensity = 12;
      soundEngine.playExplosion(true);
      this.scorches.push({ x: enemy.x, y: enemy.y, radius: 52, alpha: 0.45 });
    }

    // Sapper chain explosion damages nearby enemies
    if (enemy.kind === 'sapper') {
      this.detonateExplosion(enemy.x, enemy.y, 92, 48, '#FB923C', true);
    }

    this.addFloatingText(
      enemy.x,
      enemy.y - 10,
      `+${enemy.scrapValue} SCRAP`,
      '#FBBF24',
      enemy.kind === 'boss' ? 1.3 : 0.92
    );
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    color: string,
    isChain = false
  ): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, isChain ? 5 : 9);
    soundEngine.playExplosion(!isChain);
    this.spawnExplosionParticles(x, y, radius, color);
    this.scorches.push({ x, y, radius: radius * 0.45, alpha: 0.35 });
    if (this.scorches.length > 24) this.scorches.shift();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.radius) {
        const falloff = 1 - Math.min(0.45, (dist / (radius + e.radius)) * 0.45);
        this.damageEnemy(e, Math.round(damage * falloff), false);
      }
    }
  }

  private damageWall(amount: number): void {
    this.wallHp = Math.max(0, this.wallHp - amount);
    this.wallHitFlash = 1;
    this.shakeIntensity = Math.max(this.shakeIntensity, 8);
    this.combo = 0;
    soundEngine.playWallHit();
  }

  private spawnExplosionParticles(
    x: number,
    y: number,
    radius: number,
    color: string
  ): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      life: 0.28,
      maxLife: 0.28,
      color,
      kind: 'ring',
    });

    const count = Math.min(22, Math.max(8, Math.floor(radius / 5)));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * (radius * 2.2);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 3.5,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        color: i % 3 === 0 ? '#F8FAFC' : color,
        kind: 'spark',
      });
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
      scale,
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const boss = this.enemies.find((e) => e.kind === 'boss') ?? null;
    return {
      score: this.score,
      bestScore: this.bestScore,
      scrap: this.scrap,
      wave: this.wave,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      wallHp: this.wallHp,
      maxWallHp: this.maxWallHp,
      combo: this.combo,
      activeWeapon: this.activeWeapon,
      mortarReady: this.mortarCooldownMs <= 0,
      mortarCooldownRatio: Math.min(1, this.mortarCooldownMs / this.mortarMaxCooldownMs),
      enemiesDefeated: this.enemiesDefeated,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      lastWaveScrapEarned: this.lastWaveScrapEarned,
      lastWaveBonus: this.lastWaveBonus,
      activeBoss: boss
        ? {
            name: boss.name ?? 'Ironclad Dreadnought',
            hp: Math.max(0, boss.hp),
            maxHp: boss.maxHp,
          }
        : null,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Camera shake
    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    // 1. Tactical Arena Surface (#0F172A)
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    const grid = 64;
    for (let x = grid; x < ARENA_WIDTH; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WALL_Y);
      ctx.stroke();
    }
    for (let y = grid; y < WALL_Y; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
      ctx.stroke();
    }

    // Range arcs from bastion center
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.setLineDash([6, 8]);
    [220, 420].forEach((r) => {
      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2, WALL_Y + 40, r, Math.PI, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // 2. Ground Scorch Marks
    for (const s of this.scorches) {
      const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(15, 23, 42, ${s.alpha})`);
      grad.addColorStop(0.6, `rgba(30, 41, 59, ${s.alpha * 0.5})`);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Trench Floor & Fortified Bulkhead Wall
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(0, WALL_Y, ARENA_WIDTH, ARENA_HEIGHT - WALL_Y);

    // Rail track inside trench
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(TRENCH_MIN_X - 18, this.playerY);
    ctx.lineTo(TRENCH_MAX_X + 18, this.playerY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(TRENCH_MIN_X - 18, TRENCH_MIN_Y + 32);
    ctx.lineTo(TRENCH_MAX_X + 18, TRENCH_MIN_Y + 32);
    ctx.stroke();

    // Bulkhead wall
    const wallColor =
      this.wallHitFlash > 0.1
        ? `rgba(239, 68, 68, ${0.4 + this.wallHitFlash * 0.5})`
        : '#334155';
    ctx.fillStyle = wallColor;
    ctx.fillRect(0, WALL_Y - 8, ARENA_WIDTH, 18);

    // Steel bulkhead segments
    ctx.fillStyle = '#1E293B';
    for (let x = 20; x < ARENA_WIDTH; x += 80) {
      ctx.fillRect(x, WALL_Y - 6, 56, 14);
    }

    // Subtle emerald energy trim along top of wall
    const hpRatio = this.wallHp / this.maxWallHp;
    ctx.fillStyle = hpRatio > 0.45 ? '#10B981' : hpRatio > 0.22 ? '#F59E0B' : '#EF4444';
    ctx.fillRect(0, WALL_Y - 8, ARENA_WIDTH * hpRatio, 3);

    // 4. Incoming Enemy Artillery Strikes (ground telegraphs)
    for (const s of this.enemyStrikes) {
      const progress = 1 - s.timer / s.duration;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * progress, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Player Mortar Target Rings & Shells
    for (const m of this.playerMortars) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(m.targetX, m.targetY, m.blastRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const arcHeight = Math.sin(m.progress * Math.PI) * 95;
      const mx = m.startX + (m.targetX - m.startX) * m.progress;
      const my = m.startY + (m.targetY - m.startY) * m.progress - arcHeight;

      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(mx, my, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Flanking Sentries
    for (const sentry of this.sentries) {
      ctx.save();
      ctx.translate(sentry.x, sentry.y);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(sentry.angle);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(0, -3, 18, 6);
      if (sentry.muzzleFlash > 0.1) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.beginPath();
        ctx.arc(20, 0, 6 * sentry.muzzleFlash, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Enemies
    for (const e of this.enemies) {
      this.renderEnemy(ctx, e);
    }

    // 8. Projectiles
    for (const p of this.projectiles) {
      if (p.trail.length > 1) {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = p.radius * 1.1;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let t = 1; t < p.trail.length; t++) {
          ctx.lineTo(p.trail[t].x, p.trail[t].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Player Bastion Turret
    this.renderPlayer(ctx);

    // 10. Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        const currentR = p.size * (1 - alpha * 0.75);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 11. Floating Text
    ctx.textAlign = 'center';
    for (const f of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `700 ${Math.round(13 * f.scale)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // 12. Tactical Aim Reticle
    this.renderReticle(ctx);

    ctx.restore();
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(this.playerX, this.playerY);

    // Base chassis
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-22, -16, 44, 32, 6);
    ctx.fill();
    ctx.stroke();

    // Rotating turret
    ctx.rotate(this.playerAngle);
    const kick = -this.recoilOffset;

    ctx.fillStyle = '#CBD5E1';
    if (this.activeWeapon === 'autocannon') {
      ctx.fillRect(6 + kick, -8, 22, 5);
      ctx.fillRect(6 + kick, 3, 22, 5);
    } else if (this.activeWeapon === 'railgun') {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(6 + kick, -3.5, 28, 7);
    } else {
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(6 + kick, -7, 19, 14);
    }

    // Turret dome
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kick * 0.4, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Muzzle flash
    if (this.muzzleFlash > 0.1) {
      ctx.fillStyle = WEAPON_SPECS[this.activeWeapon].color;
      ctx.globalAlpha = this.muzzleFlash * 0.85;
      ctx.beginPath();
      ctx.arc(31 + kick, 0, 9 * this.muzzleFlash, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    ctx.save();
    ctx.translate(e.x, e.y);

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 5, e.radius * 0.95, e.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = e.hitFlash > 0.15;

    if (e.kind === 'skirmisher') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#DC2626';
      ctx.beginPath();
      ctx.moveTo(0, e.radius);
      ctx.lineTo(-e.radius, -e.radius * 0.8);
      ctx.lineTo(e.radius, -e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (e.kind === 'shieldbearer') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
      ctx.beginPath();
      ctx.roundRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2, 6);
      ctx.fill();
      // Heavy front shield arc
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 4, e.radius + 3, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (e.kind === 'sapper') {
      ctx.rotate(e.phase * 1.4);
      ctx.fillStyle = flash ? '#FFFFFF' : '#EA580C';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const rx = Math.cos(ang) * e.radius;
        const ry = Math.sin(ang) * e.radius;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'artillery') {
      ctx.fillStyle = flash ? '#FFFFFF' : '#7C3AED';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-5, 0, 10, e.radius + 4);
    } else {
      // Boss
      ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-e.radius, -e.radius * 0.8, e.radius * 2, e.radius * 1.6, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Compact health bar above damaged enemies
    if (e.hp < e.maxHp && e.kind !== 'boss') {
      const w = e.radius * 2;
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w, 4);
      ctx.fillStyle = pct > 0.5 ? '#10B981' : pct > 0.25 ? '#F59E0B' : '#EF4444';
      ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w * pct, 4);
    }
  }

  private renderReticle(ctx: CanvasRenderingContext2D): void {
    const x = this.pointerX;
    const y = this.pointerY;
    const color = WEAPON_SPECS[this.activeWeapon].color;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.stroke();

    const gap = 6;
    const arm = 16;
    ctx.beginPath();
    ctx.moveTo(x - arm, y);
    ctx.lineTo(x - gap, y);
    ctx.moveTo(x + gap, y);
    ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y - gap);
    ctx.moveTo(x, y + gap);
    ctx.lineTo(x, y + arm);
    ctx.stroke();
    ctx.restore();
  }
}
