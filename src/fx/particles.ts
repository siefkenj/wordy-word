import type { FxQuality } from './quality';
import { sprite, type SpriteKind } from './sprites';

export interface Particle {
  /** 'sprite' draws an image; 'streak' a glowing motion-blurred spark; 'ring' an expanding shockwave. */
  kind: 'sprite' | 'streak' | 'ring';
  sprite: SpriteKind;
  color: string;
  blend: GlobalCompositeOperation;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Constant acceleration, px/s². Negative ay floats upward. */
  ax: number;
  ay: number;
  /** Velocity damping per second. */
  drag: number;
  age: number;
  life: number;
  size: number;
  /** Size multiplier reached at end of life (1 = constant). */
  grow: number;
  rot: number;
  spin: number;
  /** 0..1, how strongly the brightness flickers. */
  twinkle: number;
  phase: number;
  /** Seconds to stay put and swell before moving (a drip gathering). */
  hang: number;
  /** Mirror left-right. */
  flip: boolean;
}

const DEFAULTS: Particle = {
  kind: 'sprite',
  sprite: 'glow',
  color: '#ffffff',
  blend: 'lighter',
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  ax: 0,
  ay: 0,
  drag: 0,
  age: 0,
  life: 1,
  size: 10,
  grow: 1,
  rot: 0,
  spin: 0,
  twinkle: 0,
  phase: 0,
  hang: 0,
  flip: false,
};

export class ParticleSystem {
  /** Share of optional particles to spawn; cord styles scale their counts by it. */
  density = 1;
  private max = 1600;
  private particles: Particle[] = [];
  /**
   * Where particles fade out before the canvas's edges stop them, in window coordinates: an edge at the
   * screen's own edge doesn't fade (-Infinity or Infinity). `width` is how far the fade reaches.
   */
  fade = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity, width: 1 };

  get count() {
    return this.particles.length;
  }

  configure(q: FxQuality) {
    this.density = q.density;
    this.max = q.maxParticles;
    if (this.particles.length > this.max) this.particles.length = this.max;
  }

  spawn(p: Partial<Particle>) {
    if (this.particles.length >= this.max) return;
    this.particles.push({ ...DEFAULTS, phase: Math.random() * Math.PI * 2, ...p });
  }

  update(dt: number) {
    const list = this.particles;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      if (p.age < p.hang) continue;
      const damp = Math.exp(-p.drag * dt);
      p.vx = (p.vx + p.ax * dt) * damp;
      p.vy = (p.vy + p.ay * dt) * damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    // Rotated sprites set the transform directly rather than save/restore per particle.
    const base = ctx.getTransform();
    const scale = base.a;
    let rotated = false;
    let blend: GlobalCompositeOperation | null = null;
    ctx.lineCap = 'round';

    for (const p of this.particles) {
      const e = p.age / p.life;
      let alpha = e < 0.1 ? e / 0.1 : 1 - (e - 0.1) / 0.9;
      if (p.twinkle) alpha *= 1 - p.twinkle * (0.5 + 0.5 * Math.sin(t * 22 + p.phase));
      alpha *= edgeFade(this.fade, p.x, p.y);
      if (alpha <= 0.01) continue;
      if (p.blend !== blend) ctx.globalCompositeOperation = blend = p.blend;
      ctx.globalAlpha = alpha;
      let size = p.size * (1 + (p.grow - 1) * e);
      if (p.age < p.hang) size *= 0.3 + 0.7 * (p.age / p.hang);

      if (p.kind === 'sprite' && (p.rot || p.flip)) {
        const c = Math.cos(p.rot) * scale;
        const s = Math.sin(p.rot) * scale;
        const f = p.flip ? -1 : 1;
        ctx.setTransform(c * f, s * f, -s, c, p.x * scale + base.e, p.y * scale + base.f);
        ctx.drawImage(sprite(p.sprite, p.color), -size / 2, -size / 2, size, size);
        rotated = true;
        continue;
      }
      if (rotated) {
        ctx.setTransform(base);
        rotated = false;
      }
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * (1 - e) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'streak') {
        const tail = 0.045;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * tail, p.y - p.vy * tail);
        ctx.stroke();
        const g = p.size * 7;
        ctx.drawImage(sprite('glow', p.color), p.x - g / 2, p.y - g / 2, g, g);
      } else {
        ctx.drawImage(sprite(p.sprite, p.color), p.x - size / 2, p.y - size / 2, size, size);
      }
    }
    ctx.setTransform(base);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** 1 inside, falling to 0 at the fading edges. */
function edgeFade(f: ParticleSystem['fade'], x: number, y: number): number {
  const w = f.width;
  return (
    Math.min(1, Math.max(0, (x - f.left) / w)) *
    Math.min(1, Math.max(0, (f.right - x) / w)) *
    Math.min(1, Math.max(0, (y - f.top) / w)) *
    Math.min(1, Math.max(0, (f.bottom - y) / w))
  );
}
