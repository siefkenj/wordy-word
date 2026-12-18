// Pre-rendered glowing sprites. Drawing these with drawImage is far cheaper
// than shadowBlur at draw time, which is what lets hundreds of sparkles run
// smoothly. Every shape is drawn pointing up (towards -y) so themes can
// rotate it to follow a cord.

export const ELK_FRAMES = 8;
export type ElkFrame = `elk${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`;
export const ELK_GALLOP: ElkFrame[] = Array.from({ length: ELK_FRAMES }, (_, i) => `elk${i}` as ElkFrame);

export type GemCut =
  | 'diamond'
  | 'brilliant'
  | 'oval'
  | 'emerald-cut'
  | 'pear'
  | 'trillion'
  | 'cushion'
  | 'marquise'
  | 'princess'
  | 'cabochon'
  | 'opal'
  | 'turquoise'
  | 'crystal';

export type SpriteKind =
  | 'glow'
  | 'star'
  | 'heart'
  | 'leaf'
  | 'flower'
  | 'paw'
  | 'flame'
  | 'bubble'
  | 'drop'
  | 'snowflake'
  | ElkFrame
  | GemCut;

const SIZE = 128;
const cache = new Map<string, HTMLCanvasElement>();

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Mix a #rrggbb colour towards white (amount > 0) or black (amount < 0). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = amount > 0 ? 255 : 0;
  const k = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * k);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

type Painter = (ctx: CanvasRenderingContext2D, color: string, s: number) => void;

const PAINTERS: Record<SpriteKind, Painter> = {
  glow: paintGlow,
  star: paintStar,
  heart: paintHeart,
  leaf: paintLeaf,
  flower: paintFlower,
  paw: paintPaw,
  flame: paintFlame,
  bubble: paintBubble,
  drop: paintDrop,
  snowflake: paintSnowflake,
  ...(Object.fromEntries(ELK_GALLOP.map((k, i) => [k, paintElk(i)])) as Record<ElkFrame, Painter>),
  diamond: (ctx, c, s) => facetedGem(ctx, c, s, circle(16, 0.42, 0.42), [1, 0.72, 0.42], true),
  brilliant: (ctx, c, s) => facetedGem(ctx, c, s, circle(16, 0.42, 0.42), [1, 0.72, 0.42]),
  oval: (ctx, c, s) => facetedGem(ctx, c, s, circle(16, 0.32, 0.44), [1, 0.7, 0.42]),
  'emerald-cut': (ctx, c, s) => facetedGem(ctx, c, s, cutCornerRect(0.3, 0.42, 0.11), [1, 0.8, 0.6, 0.4]),
  pear: (ctx, c, s) => facetedGem(ctx, c, s, teardrop(), [1, 0.7, 0.42]),
  trillion: (ctx, c, s) => facetedGem(ctx, c, s, trillionOutline(), [1, 0.62, 0.3]),
  cushion: (ctx, c, s) => facetedGem(ctx, c, s, superellipse(0.38, 0.38), [1, 0.72, 0.42]),
  marquise: (ctx, c, s) => facetedGem(ctx, c, s, navette(), [1, 0.68, 0.38]),
  princess: (ctx, c, s) => facetedGem(ctx, c, s, [{ x: -0.34, y: -0.34 }, { x: 0.34, y: -0.34 }, { x: 0.34, y: 0.34 }, { x: -0.34, y: 0.34 }], [1, 0.66, 0.33]),
  cabochon: (ctx, c, s) => paintCabochon(ctx, c, s, 'plain'),
  opal: (ctx, c, s) => paintCabochon(ctx, c, s, 'opal'),
  turquoise: (ctx, c, s) => paintCabochon(ctx, c, s, 'turquoise'),
  crystal: paintCrystalCluster,
};

export function sprite(kind: SpriteKind, color: string): HTMLCanvasElement {
  const key = `${kind}:${color}`;
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(SIZE / 2, SIZE / 2);
    PAINTERS[kind](ctx, color, SIZE * 0.62);
    cache.set(key, canvas);
  }
  return canvas;
}

function softGlow(ctx: CanvasRenderingContext2D, color: string, strength = 0.16) {
  ctx.shadowColor = rgba(color, 0.95);
  ctx.shadowBlur = SIZE * strength;
}

function noGlow(ctx: CanvasRenderingContext2D) {
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
}

function paintGlow(ctx: CanvasRenderingContext2D, color: string) {
  const r = SIZE / 2;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, rgba(color, 1));
  g.addColorStop(0.35, rgba(color, 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, SIZE, SIZE);
}

/** Four-pointed twinkle: soft core, long thin rays on the axes, short ones on the diagonals. */
function paintStar(ctx: CanvasRenderingContext2D, color: string) {
  const r = SIZE / 2;
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.25, rgba(color, 0.9));
  core.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = core;
  ctx.fillRect(-r, -r, SIZE, SIZE);

  const ray = (length: number, width: number, alpha: number) => {
    const g = ctx.createLinearGradient(-length, 0, length, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -width, length, 0);
    ctx.quadraticCurveTo(0, width, -length, 0);
    ctx.fill();
  };
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    ray(r * 0.98, r * 0.09, 1);
    ctx.rotate(Math.PI / 2);
  }
  ctx.rotate(Math.PI / 4);
  for (let i = 0; i < 2; i++) {
    ray(r * 0.45, r * 0.06, 0.6);
    ctx.rotate(Math.PI / 2);
  }
}

function paintHeart(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color);
  const body = ctx.createRadialGradient(-0.12 * s, -0.18 * s, 0, 0, 0, s * 0.6);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, color);
  body.addColorStop(1, rgba(color, 0.85));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, 0.38 * s);
  ctx.bezierCurveTo(-0.12 * s, 0.27 * s, -0.5 * s, 0.06 * s, -0.5 * s, -0.16 * s);
  ctx.bezierCurveTo(-0.5 * s, -0.42 * s, -0.17 * s, -0.5 * s, 0, -0.26 * s);
  ctx.bezierCurveTo(0.17 * s, -0.5 * s, 0.5 * s, -0.42 * s, 0.5 * s, -0.16 * s);
  ctx.bezierCurveTo(0.5 * s, 0.06 * s, 0.12 * s, 0.27 * s, 0, 0.38 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fill(); // second pass doubles the outer glow
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(-0.24 * s, -0.22 * s, 0.09 * s, 0.05 * s, -0.7, 0, Math.PI * 2);
  ctx.fill();
}

/** Leaf with its stem at the bottom and tip at the top. */
function paintLeaf(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.1);
  const body = ctx.createLinearGradient(-0.3 * s, 0, 0.3 * s, 0);
  body.addColorStop(0, shade(color, 0.35));
  body.addColorStop(0.5, color);
  body.addColorStop(1, shade(color, -0.35));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -0.5 * s);
  ctx.quadraticCurveTo(0.42 * s, -0.12 * s, 0, 0.48 * s);
  ctx.quadraticCurveTo(-0.42 * s, -0.12 * s, 0, -0.5 * s);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = rgba(shade(color, 0.7), 0.8);
  ctx.lineCap = 'round';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(0, 0.48 * s);
  ctx.lineTo(0, -0.4 * s);
  for (const y of [0.15, -0.05, -0.22]) {
    ctx.moveTo(0, y * s);
    ctx.lineTo(0.13 * s, (y - 0.12) * s);
    ctx.moveTo(0, y * s);
    ctx.lineTo(-0.13 * s, (y - 0.12) * s);
  }
  ctx.stroke();
}

function paintFlower(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.12);
  for (let i = 0; i < 5; i++) {
    const petal = ctx.createRadialGradient(0, -0.12 * s, 0, 0, -0.22 * s, 0.26 * s);
    petal.addColorStop(0, shade(color, 0.6));
    petal.addColorStop(1, color);
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(0, -0.24 * s, 0.15 * s, 0.24 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate((Math.PI * 2) / 5);
  }
  noGlow(ctx);
  const centre = ctx.createRadialGradient(-0.03 * s, -0.03 * s, 0, 0, 0, 0.13 * s);
  centre.addColorStop(0, '#fffbe0');
  centre.addColorStop(1, '#ffc93d');
  ctx.fillStyle = centre;
  ctx.beginPath();
  ctx.arc(0, 0, 0.12 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Paw print with the toes at the top. */
function paintPaw(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.12);
  const fill = ctx.createLinearGradient(0, -0.4 * s, 0, 0.4 * s);
  fill.addColorStop(0, shade(color, 0.35));
  fill.addColorStop(1, color);
  ctx.fillStyle = fill;
  ctx.beginPath();
  // Main pad: a soft rounded triangle.
  ctx.moveTo(0, -0.04 * s);
  ctx.bezierCurveTo(0.2 * s, -0.04 * s, 0.32 * s, 0.22 * s, 0.22 * s, 0.34 * s);
  ctx.bezierCurveTo(0.12 * s, 0.44 * s, -0.12 * s, 0.44 * s, -0.22 * s, 0.34 * s);
  ctx.bezierCurveTo(-0.32 * s, 0.22 * s, -0.2 * s, -0.04 * s, 0, -0.04 * s);
  ctx.fill();
  const toes: [number, number, number][] = [
    [-0.31, -0.13, -0.45],
    [-0.11, -0.33, -0.15],
    [0.11, -0.33, 0.15],
    [0.31, -0.13, 0.45],
  ];
  for (const [x, y, tilt] of toes) {
    ctx.beginPath();
    ctx.ellipse(x * s, y * s, 0.095 * s, 0.13 * s, tilt, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Teardrop flame, tip up, white-hot at the base. */
function paintFlame(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.2);
  const body = ctx.createRadialGradient(0, 0.22 * s, 0, 0, 0.1 * s, 0.6 * s);
  body.addColorStop(0, '#fffbe6');
  body.addColorStop(0.3, '#ffd84a');
  body.addColorStop(0.65, color);
  body.addColorStop(1, rgba(color, 0.2));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -0.52 * s);
  ctx.bezierCurveTo(0.12 * s, -0.25 * s, 0.34 * s, -0.05 * s, 0.3 * s, 0.2 * s);
  ctx.bezierCurveTo(0.27 * s, 0.38 * s, 0.12 * s, 0.44 * s, 0, 0.44 * s);
  ctx.bezierCurveTo(-0.12 * s, 0.44 * s, -0.27 * s, 0.38 * s, -0.3 * s, 0.2 * s);
  ctx.bezierCurveTo(-0.34 * s, -0.05 * s, -0.12 * s, -0.25 * s, 0, -0.52 * s);
  ctx.fill();
}

function paintBubble(ctx: CanvasRenderingContext2D, color: string, s: number) {
  const r = 0.38 * s;
  const body = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
  body.addColorStop(0, rgba(color, 0.04));
  body.addColorStop(1, rgba(color, 0.35));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  softGlow(ctx, color, 0.08);
  ctx.strokeStyle = rgba(shade(color, 0.4), 0.95);
  ctx.lineWidth = s * 0.04;
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(r * 0.35, -r * 0.45, s * 0.03, 0, Math.PI * 2);
  ctx.fill();
}

function paintSnowflake(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.12);
  ctx.strokeStyle = shade(color, 0.4);
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -0.45 * s);
    for (const [d, b] of [[0.2, 0.11], [0.32, 0.08]]) {
      ctx.moveTo(0, -d * s);
      ctx.lineTo(b * s, -(d + b) * s);
      ctx.moveTo(0, -d * s);
      ctx.lineTo(-b * s, -(d + b) * s);
    }
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
  ctx.stroke(); // second pass doubles the glow
}

/** Water drop hanging point-up, round at the bottom. */
function paintDrop(ctx: CanvasRenderingContext2D, color: string, s: number) {
  softGlow(ctx, color, 0.08);
  const body = ctx.createRadialGradient(-0.08 * s, 0.1 * s, 0, 0, 0.12 * s, 0.36 * s);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.35, rgba(shade(color, 0.3), 0.9));
  body.addColorStop(1, rgba(shade(color, -0.25), 0.85));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -0.46 * s);
  ctx.bezierCurveTo(0.08 * s, -0.26 * s, 0.28 * s, -0.04 * s, 0.28 * s, 0.14 * s);
  ctx.bezierCurveTo(0.28 * s, 0.32 * s, 0.15 * s, 0.42 * s, 0, 0.42 * s);
  ctx.bezierCurveTo(-0.15 * s, 0.42 * s, -0.28 * s, 0.32 * s, -0.28 * s, 0.14 * s);
  ctx.bezierCurveTo(-0.28 * s, -0.04 * s, -0.08 * s, -0.26 * s, 0, -0.46 * s);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = s * 0.02;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-0.11 * s, 0.08 * s, 0.05 * s, 0.09 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * One frame of a galloping elk, facing right with hooves near the bottom.
 * The legs swing on a cycle; front and back pairs move opposite each other.
 */
function paintElk(frame: number): Painter {
  return (ctx, color, s) => {
    const phase = (frame / ELK_FRAMES) * Math.PI * 2;
    ctx.translate(0, 0.08 * s);
    ctx.rotate(0.08 * Math.sin(phase)); // rocking-horse pitch
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const far = shade(color, -0.4);

    const leg = (hipX: number, hipY: number, hip: number, knee: number, tone: string) => {
      const upper = 0.16 * s;
      const lower = 0.16 * s;
      const kx = hipX * s + Math.sin(hip) * upper;
      const ky = hipY * s + Math.cos(hip) * upper;
      ctx.strokeStyle = tone;
      ctx.lineWidth = 0.055 * s;
      ctx.beginPath();
      ctx.moveTo(hipX * s, hipY * s);
      ctx.lineTo(kx, ky);
      ctx.lineTo(kx + Math.sin(hip + knee) * lower, ky + Math.cos(hip + knee) * lower);
      ctx.stroke();
    };
    const front = (p: number, tone: string, x: number) => leg(x, 0.04, 0.65 * Math.sin(p), -1.0 * (0.5 + 0.5 * Math.cos(p)), tone);
    const back = (p: number, tone: string, x: number) => leg(x, 0.03, -0.6 * Math.sin(p), 0.9 * (0.5 - 0.5 * Math.cos(p)), tone);

    softGlow(ctx, color, 0.1);
    front(phase + 0.7, far, 0.19);
    back(phase + 0.7, far, -0.17);

    ctx.fillStyle = color;
    const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => {
      ctx.beginPath();
      ctx.ellipse(x * s, y * s, rx * s, ry * s, rot, 0, Math.PI * 2);
      ctx.fill();
    };
    blob(0, 0, 0.27, 0.12); // barrel
    blob(0.15, -0.03, 0.13, 0.13); // shoulders
    blob(-0.18, -0.01, 0.11, 0.11); // rump
    blob(-0.3, -0.07, 0.045, 0.025, 0.5); // tail
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.12 * s;
    const neck = 0.1 * Math.sin(phase + 1);
    const headX = 0.36 + neck * 0.3;
    const headY = -0.27 + neck * 0.2;
    ctx.beginPath();
    ctx.moveTo(0.17 * s, -0.06 * s);
    ctx.lineTo(headX * s, headY * s);
    ctx.stroke();
    blob(headX + 0.05, headY + 0.03, 0.1, 0.05, 0.5); // head
    blob(headX - 0.03, headY - 0.05, 0.045, 0.02, -0.6); // ear

    // Antlers: a swept-back beam with tines.
    ctx.strokeStyle = shade(color, 0.25);
    ctx.lineWidth = 0.03 * s;
    const ax = headX * s;
    const ay = (headY - 0.06) * s;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax - 0.06 * s, ay - 0.16 * s, ax - 0.2 * s, ay - 0.25 * s);
    for (const [fx, fy, tx, ty] of [
      [0, -0.02, 0.09, -0.06],
      [-0.03, -0.09, 0.03, -0.2],
      [-0.08, -0.16, -0.05, -0.3],
      [-0.14, -0.21, -0.14, -0.33],
    ]) {
      ctx.moveTo(ax + fx * s, ay + fy * s);
      ctx.lineTo(ax + tx * s, ay + ty * s);
    }
    ctx.stroke();

    front(phase, color, 0.16);
    back(phase, color, -0.21);
  };
}

// ---------- gems ----------

type V = { x: number; y: number };

function circle(n: number, rx: number, ry: number): V[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * rx, y: Math.sin(a) * ry };
  });
}

function superellipse(rx: number, ry: number): V[] {
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    return { x: Math.sign(c) * Math.abs(c) ** 0.5 * rx, y: Math.sign(sn) * Math.abs(sn) ** 0.5 * ry };
  });
}

function cutCornerRect(hw: number, hh: number, cut: number): V[] {
  return [
    { x: -hw + cut, y: -hh }, { x: hw - cut, y: -hh }, { x: hw, y: -hh + cut }, { x: hw, y: hh - cut },
    { x: hw - cut, y: hh }, { x: -hw + cut, y: hh }, { x: -hw, y: hh - cut }, { x: -hw, y: -hh + cut },
  ];
}

/** Pear: point at the top, round at the bottom. */
function teardrop(): V[] {
  return Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    return { x: Math.sin(t) * Math.sin(t / 2) * 0.4, y: -Math.cos(t) * 0.45 + 0.04 };
  });
}

/** Marquise: long, pointed at both ends. */
function navette(): V[] {
  const pts: V[] = [];
  for (let i = 0; i < 8; i++) pts.push({ x: Math.sin((i / 8) * Math.PI) * 0.25, y: -0.46 + (i / 8) * 0.92 });
  for (let i = 0; i < 8; i++) pts.push({ x: -Math.sin((i / 8) * Math.PI) * 0.25, y: 0.46 - (i / 8) * 0.92 });
  return pts;
}

/** Triangle with gently bowed sides. */
function trillionOutline(): V[] {
  const pts: V[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    const m = a + Math.PI / 3;
    pts.push({ x: Math.cos(a) * 0.46, y: Math.sin(a) * 0.46 + 0.05 }, { x: Math.cos(m) * 0.3, y: Math.sin(m) * 0.3 + 0.05 });
  }
  return pts;
}

function rainbow(i: number): string {
  const hues = ['#ff6b6b', '#ffd36b', '#8bff8b', '#6bdcff', '#a98bff', '#ff8bd8'];
  return hues[i % hues.length];
}

function mixHex(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/**
 * Faceted gem seen from above: the outline is shrunk into concentric rings
 * (inner ones slightly turned, for a brilliant's star facets), and each
 * facet is shaded by which way it faces a light at the top left.
 */
function facetedGem(ctx: CanvasRenderingContext2D, color: string, s: number, outline: V[], rings: number[], fire = false) {
  const n = outline.length;
  const ring = (r: number, k: number) => {
    const twist = k > 0 && n >= 12 ? (k % 2) * (Math.PI / n) : 0;
    const c = Math.cos(twist);
    const sn = Math.sin(twist);
    return outline.map((p) => ({ x: (p.x * c - p.y * sn) * r * s, y: (p.x * sn + p.y * c) * r * s }));
  };
  const levels = rings.map(ring);
  const path = (pts: V[]) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.closePath();
  };

  softGlow(ctx, color, 0.14);
  ctx.fillStyle = color;
  path(levels[0]);
  ctx.fill();
  noGlow(ctx);

  const light = -Math.PI * 0.75;
  for (let k = 0; k + 1 < levels.length; k++) {
    const outer = levels[k];
    const inner = levels[k + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const mx = (outer[i].x + outer[j].x) / 2;
      const my = (outer[i].y + outer[j].y) / 2;
      const facing = Math.cos(Math.atan2(my, mx) - light);
      let fill = shade(color, Math.max(-0.6, Math.min(0.7, facing * 0.45 + k * 0.12 + (i % 2 ? 0.06 : -0.06))));
      if (fire) fill = mixHex(fill, rainbow(i + k * 2), 0.22);
      ctx.fillStyle = fill;
      path([outer[i], outer[j], inner[j], inner[i]]);
      ctx.fill();
    }
  }
  const table = levels[levels.length - 1];
  ctx.fillStyle = shade(color, fire ? 0.75 : 0.4);
  path(table);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = s * 0.012;
  for (const lv of levels) {
    path(lv);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    ctx.moveTo(levels[0][i].x, levels[0][i].y);
    for (const lv of levels.slice(1)) ctx.lineTo(lv[i].x, lv[i].y);
  }
  ctx.stroke();
  glint(ctx, -0.12 * s, -0.16 * s, 0.13 * s);
}

function glint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

/** Smooth domed stone; opal shows flecks of colour, turquoise dark veins. */
function paintCabochon(ctx: CanvasRenderingContext2D, color: string, s: number, kind: 'plain' | 'opal' | 'turquoise') {
  const rx = 0.36 * s;
  const ry = 0.3 * s;
  softGlow(ctx, color, 0.14);
  const dome = ctx.createRadialGradient(-0.1 * s, -0.1 * s, 0, 0, 0, 0.42 * s);
  dome.addColorStop(0, shade(color, 0.6));
  dome.addColorStop(0.55, color);
  dome.addColorStop(1, shade(color, -0.45));
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);

  ctx.save();
  ctx.clip();
  if (kind === 'opal') {
    ctx.globalCompositeOperation = 'lighter';
    const flecks: [number, number, number, string][] = [
      [-0.15, -0.05, 0.11, '#ff5fd0'], [0.1, -0.12, 0.1, '#5fffe0'], [0.18, 0.08, 0.09, '#ffe45f'],
      [-0.05, 0.12, 0.1, '#5f8bff'], [-0.22, 0.1, 0.07, '#8bff5f'], [0.02, -0.02, 0.07, '#ff9b5f'],
    ];
    for (const [x, y, r, c] of flecks) {
      const g = ctx.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s);
      g.addColorStop(0, rgba(c, 0.7));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  } else if (kind === 'turquoise') {
    ctx.strokeStyle = 'rgba(40, 30, 20, 0.55)';
    ctx.lineWidth = s * 0.018;
    ctx.beginPath();
    ctx.moveTo(-0.36 * s, -0.05 * s);
    ctx.lineTo(-0.15 * s, -0.1 * s);
    ctx.lineTo(-0.02 * s, 0.04 * s);
    ctx.lineTo(0.2 * s, -0.02 * s);
    ctx.lineTo(0.36 * s, 0.1 * s);
    ctx.moveTo(-0.15 * s, -0.1 * s);
    ctx.lineTo(-0.1 * s, -0.3 * s);
    ctx.moveTo(-0.02 * s, 0.04 * s);
    ctx.lineTo(0.05 * s, 0.3 * s);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-0.12 * s, -0.13 * s, 0.11 * s, 0.05 * s, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Cluster of three six-sided crystal points growing from a base. */
function paintCrystalCluster(ctx: CanvasRenderingContext2D, color: string, s: number) {
  const point = (x: number, h: number, w: number, lean: number) => {
    ctx.save();
    ctx.translate(x * s, 0.4 * s);
    ctx.rotate(lean);
    const W = w * s;
    const H = h * s;
    const tip = W * 1.1;
    const face = (pts: number[][], fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fill();
    };
    face([[-W, 0], [-W, -H + tip], [0, -H], [0, 0]], rgba(shade(color, 0.35), 0.92));
    face([[0, 0], [0, -H], [W, -H + tip], [W, 0]], rgba(shade(color, -0.2), 0.92));
    face([[-W, -H + tip], [0, -H], [0, -H + tip * 0.75]], rgba(shade(color, 0.7), 0.95));
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = s * 0.012;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -H);
    ctx.stroke();
    ctx.restore();
  };
  softGlow(ctx, color, 0.12);
  point(-0.15, 0.55, 0.1, -0.38);
  point(0.16, 0.6, 0.1, 0.42);
  noGlow(ctx);
  point(0, 0.82, 0.12, 0.02);
  glint(ctx, -0.03 * s, -0.3 * s, 0.1 * s);
}
