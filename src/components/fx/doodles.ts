import { clamp, smooth } from './whileSeen';

// Chalk drawings for the board on the About page. Each one is given a square
// to draw in, `s` wide. `grow` runs from 0 to 1 while it is being drawn, and
// `t` is how long it has been going since.

const WHITE = '#f4f1e8';
const YELLOW = '#ffd76b';
const PINK = '#ff9fb2';

type Point = [number, number];
type Pen = CanvasRenderingContext2D;

/** Always the same wobble for the same line, so nothing crawls. */
const wobble = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v) - 0.5;
};

/** A hand-drawn line through some points, drawn only as far as `share`. */
const line = (pen: Pen, points: Point[], share = 1, colour = WHITE, width = 2.6) => {
  if (share <= 0 || points.length < 2) return;
  const lengths = points.slice(1).map(([x, y], n) => Math.hypot(x - points[n][0], y - points[n][1]));
  let left = lengths.reduce((sum, one) => sum + one, 0) * Math.min(share, 1);
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  const seed = Math.round(points[0][0] * 7 + points[0][1] * 13);
  pen.moveTo(points[0][0], points[0][1]);
  for (let n = 0; n < lengths.length && left > 0; n += 1) {
    const [from, to] = [points[n], points[n + 1]];
    const k = Math.min(left / Math.max(lengths[n], 0.001), 1);
    left -= lengths[n];
    const [x, y] = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
    const bow = lengths[n] > 14 ? 1.6 : 0;
    pen.quadraticCurveTo((from[0] + x) / 2 + wobble(seed + n) * bow * 2, (from[1] + y) / 2 + wobble(seed + n + 9) * bow * 2, x, y);
  }
  pen.stroke();
};

const ring = (pen: Pen, x: number, y: number, rx: number, ry = rx, share = 1, colour = WHITE, tilt = 0, width = 2.6) => {
  const points: Point[] = [];
  for (let n = 0; n <= 28; n += 1) {
    const a = (n / 28) * Math.PI * 2 - 1.2;
    const [u, v] = [Math.cos(a) * rx, Math.sin(a) * ry];
    points.push([x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt)]);
  }
  line(pen, points, share, colour, width);
};

const blob = (pen: Pen, x: number, y: number, r: number, colour = WHITE) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, Math.max(r, 0), 0, Math.PI * 2);
  pen.fill();
};

/** Shaded in with the side of the chalk. */
const shade = (pen: Pen, x: number, y: number, w: number, h: number, colour = WHITE, gap = 5) => {
  if (w <= 0 || h <= 0) return;
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.strokeStyle = colour;
  pen.lineWidth = 2.1;
  pen.beginPath();
  for (let k = -h; k < w; k += gap) {
    pen.moveTo(x + k, y + h);
    pen.lineTo(x + k + h, y);
  }
  pen.stroke();
  pen.restore();
};

const box = (pen: Pen, x: number, y: number, w: number, h: number, share = 1, colour = WHITE) =>
  line(pen, [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], share, colour);

const part = (grow: number, from: number, to: number) => smooth(clamp((grow - from) / (to - from)));

type Doodle = (pen: Pen, s: number, grow: number, t: number) => void;

/** Dots fall into bins until they make a bell, then the curve is drawn on. */
const statistics: Doodle = (pen, s, grow, t) => {
  const base = s * 0.86;
  line(pen, [[s * 0.06, s * 0.08], [s * 0.06, base], [s * 0.96, base]], part(grow, 0, 0.5));
  const bins = 9;
  const wide = (s * 0.82) / bins;
  const clock = t % 9;
  const filled = clamp(clock / 5);
  for (let n = 0; n < bins; n += 1) {
    const bell = Math.exp(-(((n - 4) / 2) ** 2));
    const high = s * 0.62 * bell * smooth(clamp(filled * 1.25 - Math.abs(wobble(n)) * 0.3)) * part(grow, 0.5, 1);
    const x = s * 0.11 + n * wide;
    if (high > 3) {
      box(pen, x + 2, base - high, wide - 4, high);
      shade(pen, x + 2, base - high, wide - 4, high, WHITE, 6);
    }
    if (filled > 0.02 && filled < 1) {
      const drop = (clock * 1.7 + Math.abs(wobble(n + 20)) * 2) % 1;
      if (Math.abs(wobble(Math.floor(clock * 1.7) + n)) < bell * 0.5) blob(pen, x + wide / 2, s * 0.04 + (base - high - s * 0.04) * drop * drop, s * 0.017, YELLOW);
    }
  }
  const curve: Point[] = [];
  for (let n = 0; n <= 40; n += 1) {
    const u = n / 40;
    curve.push([s * 0.09 + u * s * 0.86, base - s * 0.7 * Math.exp(-(((u - 0.5) * 4.5) ** 2)) - 3]);
  }
  line(pen, curve, clamp((clock - 5) / 1.3), YELLOW, 3.4);
};

/** A small network, with a signal running through it layer by layer. */
const network: Doodle = (pen, s, grow, t) => {
  const layers = [3, 5, 5, 2];
  const place = (l: number, n: number): Point => [s * (0.1 + l * 0.27), s * (0.5 + (n - (layers[l] - 1) / 2) * 0.19)];
  const pulse = (t * 0.55) % 1.35;
  layers.slice(1).forEach((count, l) => {
    for (let a = 0; a < layers[l]; a += 1) {
      for (let b = 0; b < count; b += 1) {
        const [from, to] = [place(l, a), place(l + 1, b)];
        pen.globalAlpha = 0.42;
        line(pen, [from, to], part(grow, 0.15 + l * 0.2, 0.5 + l * 0.2), WHITE, 1.4);
        pen.globalAlpha = 1;
        const k = clamp((pulse - l * 0.33) / 0.33);
        if (grow >= 1 && k > 0 && k < 1 && Math.abs(wobble(a * 7 + b * 3 + l + Math.floor(t * 0.55 / 1.35))) < 0.24) {
          line(pen, [[from[0] + (to[0] - from[0]) * Math.max(k - 0.25, 0), from[1] + (to[1] - from[1]) * Math.max(k - 0.25, 0)], [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]], 1, YELLOW, 3.4);
        }
      }
    }
  });
  layers.forEach((count, l) => {
    for (let n = 0; n < count; n += 1) {
      const [x, y] = place(l, n);
      const share = part(grow, l * 0.2, 0.3 + l * 0.2);
      if (share <= 0) continue;
      pen.save();
      pen.globalCompositeOperation = 'destination-out';
      blob(pen, x, y, s * 0.05);
      pen.restore();
      ring(pen, x, y, s * 0.05, s * 0.05, share);
      const lit = 1 - Math.abs(pulse - l * 0.33 - 0.04) * 5;
      if (grow >= 1 && lit > 0) blob(pen, x, y, s * 0.036 * lit, YELLOW);
    }
  });
};

/** Two tables, joined on a key that keeps changing. */
const tables: Doodle = (pen, s, grow, t) => {
  const rows = 5;
  const tall = s * 0.115;
  const sheets: [number, number][] = [[s * 0.03, s * 0.16], [s * 0.6, s * 0.28]];
  const keys = [[1, 3], [3, 0], [0, 2], [4, 4], [2, 1]];
  const now = Math.floor(t / 1.5) % keys.length;
  const passed = (t / 1.5) % 1;
  sheets.forEach(([x, y], n) => {
    const w = s * 0.36;
    const share = part(grow, n * 0.25, 0.6 + n * 0.25);
    box(pen, x, y, w, tall * (rows + 1), share);
    if (share > 0.4) shade(pen, x, y, w * clamp((share - 0.4) * 2), tall, WHITE, 5);
    for (let r = 1; r <= rows; r += 1) line(pen, [[x, y + r * tall], [x + w, y + r * tall]], part(grow, 0.3 + r * 0.05 + n * 0.1, 0.6 + r * 0.05 + n * 0.1), WHITE, 1.6);
    line(pen, [[x + w * 0.4, y], [x + w * 0.4, y + tall * (rows + 1)]], part(grow, 0.6, 1), WHITE, 1.6);
    if (grow >= 1) shade(pen, x + 2, y + (keys[now][n] + 1) * tall + 2, (w - 4) * clamp(passed * 5), tall - 4, YELLOW, 4);
  });
  if (grow >= 1) {
    const from: Point = [sheets[0][0] + s * 0.36, sheets[0][1] + (keys[now][0] + 1.5) * tall];
    const to: Point = [sheets[1][0], sheets[1][1] + (keys[now][1] + 1.5) * tall];
    const path: Point[] = [];
    for (let n = 0; n <= 16; n += 1) path.push([from[0] + ((to[0] - from[0]) * n) / 16, from[1] + (to[1] - from[1]) * smooth(n / 16)]);
    line(pen, path, clamp((passed - 0.15) * 4), YELLOW, 3.4);
  }
};

/** Every swap a bubble sort makes on these, worked out once. */
const SORT = (() => {
  const bars = [6, 2, 8, 4, 9, 1, 7, 3, 5];
  const steps: { order: number[]; a: number; swap: boolean }[] = [];
  const now = [...bars];
  for (let end = now.length - 1; end > 0; end -= 1) {
    for (let a = 0; a < end; a += 1) {
      const swap = now[a] > now[a + 1];
      if (swap || a % 2 === 0) steps.push({ order: [...now], a, swap });
      if (swap) [now[a], now[a + 1]] = [now[a + 1], now[a]];
    }
  }
  return { steps, done: now };
})();

const sorting: Doodle = (pen, s, grow, t) => {
  const base = s * 0.88;
  const wide = (s * 0.92) / 9;
  line(pen, [[s * 0.02, base], [s * 0.98, base]], part(grow, 0, 0.3));
  const clock = (t * 5) % (SORT.steps.length + 16);
  const at = Math.floor(clock);
  const step = SORT.steps[at];
  const order = step?.order ?? SORT.done;
  order.forEach((value, n) => {
    const high = value * s * 0.085 * part(grow, 0.2 + n * 0.05, 0.6 + n * 0.05);
    let x = s * 0.04 + n * wide;
    const busy = step && (n === step.a || n === step.a + 1);
    if (busy && step.swap) x += wide * smooth(clamp((clock - at) * 1.3)) * (n === step.a ? 1 : -1);
    const tint = busy ? YELLOW : !step && clock - SORT.steps.length > n ? PINK : WHITE;
    box(pen, x + 2, base - high, wide - 5, high, 1, tint);
    shade(pen, x + 2, base - high, wide - 5, high, tint, busy ? 4 : 7);
  });
};

/** Requests going in one side of a system and coming out of the store. */
const system: Doodle = (pen, s, grow, t) => {
  const servers = [0.16, 0.5, 0.84].map((v) => v * s);
  const hub: Point = [s * 0.3, s * 0.5];
  box(pen, s * 0.01, s * 0.41, s * 0.13, s * 0.18, part(grow, 0, 0.3));
  line(pen, [[s * 0.03, s * 0.65], [s * 0.12, s * 0.65]], part(grow, 0.1, 0.3));
  line(pen, [[s * 0.14, s * 0.5], [s * 0.24, s * 0.5]], part(grow, 0.2, 0.4));
  line(pen, [[hub[0] - s * 0.06, hub[1]], [hub[0], hub[1] - s * 0.09], [hub[0] + s * 0.06, hub[1]], [hub[0], hub[1] + s * 0.09], [hub[0] - s * 0.06, hub[1]]], part(grow, 0.25, 0.5));
  servers.forEach((y, n) => {
    line(pen, [[hub[0] + s * 0.06, hub[1]], [s * 0.5, y]], part(grow, 0.4 + n * 0.05, 0.65 + n * 0.05), WHITE, 1.8);
    box(pen, s * 0.5, y - s * 0.09, s * 0.18, s * 0.18, part(grow, 0.5 + n * 0.05, 0.8 + n * 0.05));
    [0.03, 0.09].forEach((d) => line(pen, [[s * 0.53, y - s * 0.06 + d * s], [s * 0.62, y - s * 0.06 + d * s]], part(grow, 0.7, 0.9), WHITE, 1.8));
    line(pen, [[s * 0.68, y], [s * 0.81, hub[1]]], part(grow, 0.65 + n * 0.05, 0.9), WHITE, 1.8);
  });
  const store = part(grow, 0.7, 1);
  ring(pen, s * 0.89, s * 0.37, s * 0.08, s * 0.035, store);
  line(pen, [[s * 0.81, s * 0.37], [s * 0.81, s * 0.63]], store);
  line(pen, [[s * 0.97, s * 0.37], [s * 0.97, s * 0.63]], store);
  [0.5, 0.63].forEach((v) => line(pen, [[s * 0.81, s * v], [s * 0.85, s * (v + 0.03)], [s * 0.93, s * (v + 0.03)], [s * 0.97, s * v]], store));
  if (grow < 1) return;
  for (let n = 0; n < 5; n += 1) {
    const k = (t * 0.42 + n / 5) % 1;
    const y = servers[(n + Math.floor(t * 0.42 + n / 5)) % 3];
    const path: Point[] = [[s * 0.14, s * 0.5], hub, [s * 0.5, y], [s * 0.68, y], [s * 0.85, s * 0.5]];
    const leg = Math.min(Math.floor(k * 4), 3);
    const u = k * 4 - leg;
    blob(pen, path[leg][0] + (path[leg + 1][0] - path[leg][0]) * u, path[leg][1] + (path[leg + 1][1] - path[leg][1]) * u, s * 0.024, YELLOW);
  }
};

/** A tree being walked level by level. */
const tree: Doodle = (pen, s, grow, t) => {
  const spots: Point[] = [[0.5, 0.12], [0.26, 0.37], [0.74, 0.37], [0.12, 0.62], [0.4, 0.62], [0.6, 0.62], [0.88, 0.62], [0.05, 0.87], [0.2, 0.87], [0.95, 0.87]].map(([x, y]) => [x * s, y * s]);
  const above = [0, 0, 0, 1, 1, 2, 2, 3, 3, 6];
  const clock = (t * 2.1) % (spots.length + 4);
  spots.forEach((spot, n) => {
    if (n === 0) return;
    const from = spots[above[n]];
    line(pen, [from, spot], part(grow, n * 0.07, 0.25 + n * 0.07));
    if (grow >= 1) line(pen, [from, spot], clamp((clock - n) * 2 + 1), YELLOW, 3.4);
  });
  spots.forEach(([x, y], n) => {
    const share = part(grow, n * 0.07, 0.25 + n * 0.07);
    if (share <= 0) return;
    pen.save();
    pen.globalCompositeOperation = 'destination-out';
    blob(pen, x, y, s * 0.055);
    pen.restore();
    const reached = grow >= 1 && clock > n;
    ring(pen, x, y, s * 0.055, s * 0.055, share, reached ? YELLOW : WHITE);
    if (reached) blob(pen, x, y, s * 0.032 * clamp((clock - n) * 4), YELLOW);
  });
};

/** Three orbits round a nucleus. */
const atom: Doodle = (pen, s, grow, t) => {
  [0, 1, 2].forEach((n) => {
    const tilt = (n * Math.PI) / 3;
    ring(pen, s * 0.5, s * 0.5, s * 0.44, s * 0.15, part(grow, n * 0.2, 0.5 + n * 0.2), WHITE, tilt);
    if (grow < 1) return;
    const a = t * (2.1 + n * 0.4) + n * 2;
    const [u, v] = [Math.cos(a) * s * 0.44, Math.sin(a) * s * 0.15];
    blob(pen, s * 0.5 + u * Math.cos(tilt) - v * Math.sin(tilt), s * 0.5 + u * Math.sin(tilt) + v * Math.cos(tilt), s * 0.028, YELLOW);
  });
  [[-1, -0.5], [1, -0.4], [0, 1]].forEach(([x, y], n) => blob(pen, s * (0.5 + x * 0.028), s * (0.5 + y * 0.028), s * 0.034 * part(grow, 0.6, 1), n === 1 ? PINK : WHITE));
};

/** A circle being unrolled into a wave. */
const circle: Doodle = (pen, s, grow, t) => {
  const r = s * 0.17;
  const [x, y] = [s * 0.2, s * 0.5];
  ring(pen, x, y, r, r, part(grow, 0, 0.5));
  line(pen, [[s * 0.02, y], [s * 0.99, y]], part(grow, 0.3, 0.8), WHITE, 1.6);
  line(pen, [[s * 0.44, s * 0.24], [s * 0.44, s * 0.76]], part(grow, 0.5, 0.9), WHITE, 1.6);
  if (grow < 1) return;
  const a = t * 2.2;
  const tip: Point = [x + Math.cos(a) * r, y - Math.sin(a) * r];
  line(pen, [[x, y], tip], 1, YELLOW, 3.4);
  const waveAt = (u: number): Point => [s * 0.44 + u * s * 0.54, y - Math.sin(a - u * 9) * r];
  pen.setLineDash([5, 6]);
  line(pen, [tip, waveAt(0)], 1, YELLOW, 1.8);
  pen.setLineDash([]);
  line(pen, Array.from({ length: 41 }, (_, n) => waveAt((n / 40) * clamp(t / 3))), 1, WHITE, 3.2);
  blob(pen, tip[0], tip[1], s * 0.024, YELLOW);
};

/** A ball thrown at an angle, again and again. */
const throwing: Doodle = (pen, s, grow, t) => {
  const base = s * 0.84;
  line(pen, [[s * 0.06, s * 0.1], [s * 0.06, base], [s * 0.97, base]], part(grow, 0, 0.5));
  const at = (u: number, high: number): Point => [s * 0.06 + u * s * 0.84, base - 4 * high * u * (1 - u) * s];
  const throwNow = Math.floor(t / 2.3) % 3;
  [0.24, 0.44, 0.64].forEach((high, n) => {
    pen.setLineDash([7, 8]);
    line(pen, Array.from({ length: 25 }, (_, k) => at(k / 24, high)), part(grow, 0.3 + n * 0.15, 0.7 + n * 0.15), WHITE, 2);
    pen.setLineDash([]);
  });
  if (grow < 1) return;
  const u = clamp(((t % 2.3) / 2.3) * 1.15);
  const high = [0.24, 0.44, 0.64][throwNow];
  line(pen, Array.from({ length: 25 }, (_, k) => at((k / 24) * u, high)), 1, YELLOW, 3.4);
  const [x, y] = at(u, high);
  blob(pen, x, y, s * 0.036, YELLOW);
};

export const DOODLES: Record<string, Doodle> = {
  STATISTICS: statistics,
  DEEP_LEARNING: network,
  DATABASE_SYSTEMS: tables,
  ALGORITHMS: sorting,
  SYSTEM_DESIGN: system,
  'DSA_200+_LEETCODE': tree,
  atom,
  circle,
  throwing,
};
