import type { Skill } from '../../data/stack';
import { loadImage } from './gl';

/** Margin around a logo inside its square, as a share of the square. */
const MARGIN = 0.08;

/** The logo, or the skill's name where there is no logo, in a square. */
const drawSquare = async ({ logo, name, ink }: Skill, size: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('2d canvas unavailable');
  const room = size * (1 - MARGIN * 2);

  if (logo) {
    const image = await loadImage(`/stack/${logo}.svg`);
    const scale = room / Math.max(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    pen.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  } else {
    const font = (pixels: number) => `800 ${pixels}px Inter, ui-sans-serif, system-ui, sans-serif`;
    // A long name breaks where its capitals start: Light, GBM.
    const lines = name.length > 6 ? name.split(/(?<=[a-z])(?=[A-Z])/) : [name];
    pen.font = font(100);
    const widest = Math.max(...lines.map((line) => pen.measureText(line).width));
    const pixels = Math.min((room / widest) * 100, room / lines.length);
    pen.font = font(pixels);
    pen.fillStyle = ink ?? '#ffffff';
    pen.textAlign = 'center';
    lines.forEach((line, row) => {
      pen.fillText(line, size / 2, size / 2 + pixels * (0.36 + (row - (lines.length - 1) / 2) * 0.86));
    });
  }
  return pen.getImageData(0, 0, size, size);
};

/** For every pixel, the nearest one where `seed` holds: an 8-way sweep. */
const nearestOf = (size: number, seed: (index: number) => boolean) => {
  const near = new Int32Array(size * size).fill(-1);
  for (let i = 0; i < near.length; i += 1) if (seed(i)) near[i] = i;
  const gap = (x: number, y: number, other: number) => {
    const dx = x - (other % size);
    const dy = y - Math.floor(other / size);
    return dx * dx + dy * dy;
  };
  const look = (x: number, y: number, dx: number, dy: number) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= size || ny >= size) return;
    const other = near[ny * size + nx];
    if (other < 0) return;
    const here = near[y * size + x];
    if (here < 0 || gap(x, y, other) < gap(x, y, here)) near[y * size + x] = other;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) [[-1, 0], [0, -1], [-1, -1], [1, -1]].forEach(([dx, dy]) => look(x, y, dx, dy));
    for (let x = size - 1; x >= 0; x -= 1) look(x, y, 1, 0);
  }
  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = size - 1; x >= 0; x -= 1) [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([dx, dy]) => look(x, y, dx, dy));
    for (let x = 0; x < size; x += 1) look(x, y, -1, 0);
  }
  return near;
};

/**
 * What the shader carves from: the distance from every point to the outline
 * (negative inside, in half-squares), and the logo's colours spread outwards
 * so the cut edges have a colour of their own.
 */
export const carve = async (skill: Skill, size: number) => {
  const { data } = await drawSquare(skill, size);
  const alpha = (index: number) => data[index * 4 + 3] / 255;
  const inside = nearestOf(size, (index) => alpha(index) >= 0.5);
  const outside = nearestOf(size, (index) => alpha(index) < 0.5);

  const rough = new Float32Array(size * size);
  const colour = new Uint8Array(size * size * 4);
  for (let i = 0; i < rough.length; i += 1) {
    const a = alpha(i);
    const other = a >= 0.5 ? outside[i] : inside[i];
    const x = (i % size) - (other % size);
    const y = Math.floor(i / size) - Math.floor(other / size);
    const reach = other < 0 ? size : Math.hypot(x, y);
    if (a > 0.02 && a < 0.98 && reach < 1.5) rough[i] = 0.5 - a;
    else rough[i] = a >= 0.5 ? -(reach - 0.5 + (other < 0 ? 0 : alpha(other))) : reach + 0.5 - alpha(other);

    const from = (a >= 0.5 ? i : Math.max(inside[i], 0)) * 4;
    colour.set([data[from], data[from + 1], data[from + 2], 255], i * 4);
  }

  // One soft pass, or the bevels show the pixels they were measured from.
  const shape = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sum = 0;
      let weight = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = Math.min(Math.max(x + dx, 0), size - 1);
          const ny = Math.min(Math.max(y + dy, 0), size - 1);
          const w = (2 - Math.abs(dx)) * (2 - Math.abs(dy));
          sum += rough[ny * size + nx] * w;
          weight += w;
        }
      }
      shape[y * size + x] = sum / weight / (size / 2);
    }
  }
  return { shape, colour };
};

export const LOGO_VERTEX = `#version 300 es
in vec2 a_at;
out vec2 v_at;
void main() { v_at = a_at; gl_Position = vec4(a_at, 0., 1.); }`;

/** Walks a ray through the logo as a solid, thick object with soft edges. */
export const LOGO_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 v_at;
uniform sampler2D u_shape;
uniform sampler2D u_colour;
uniform mat3 u_turn;     // object to world
uniform vec3 u_at;       // where it is
uniform float u_scale;
uniform vec2 u_view;     // half width and half height of the view, at z 0
uniform float u_pixel;   // size of a pixel there
uniform vec3 u_page;     // the colour of the room it is in
out vec4 o;

const float EYE = 5.;
const float THICK = .17;
const float SOFT = .045;

float solid(vec3 p) {
  vec2 inBox = clamp(p.xy, -.995, .995);
  float flat_ = textureLod(u_shape, vec2(inBox.x, -inBox.y) * .5 + .5, 0.).r + length(p.xy - inBox);
  vec2 w = vec2(flat_ + SOFT, abs(p.z) - THICK + SOFT);
  return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - SOFT;
}

vec3 room(vec3 r) {
  // A long softbox overhead, a strip to one side, and the page all around.
  float box = smoothstep(.45, .75, r.y) * smoothstep(-.4, .2, r.z);
  float strip = smoothstep(.1, 0., abs(r.x + .72)) * smoothstep(-.7, 0., r.y);
  return u_page * .35 + vec3(1.) * (box * .9 + strip * .7);
}

void main() {
  vec3 from = transpose(u_turn) * (vec3(0., 0., EYE) - u_at) / u_scale;
  vec3 way = normalize(transpose(u_turn) * vec3(v_at * u_view, -EYE));

  // Only walk the part of the ray inside its box.
  vec3 size = vec3(1.02, 1.02, THICK + .02);
  vec3 a = (-size - from) / way;
  vec3 b = (size - from) / way;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float t = max(max(lo.x, lo.y), lo.z);
  float end = min(min(hi.x, hi.y), hi.z);
  if (t > end) discard;

  float pixel = u_pixel / u_scale;
  float closest = 1e3;
  float at = t;
  for (int i = 0; i < 90; i++) {
    float d = solid(from + way * t);
    if (d < closest) { closest = d; at = t; }
    if (d < pixel * .25 || t > end) break;
    t += max(d * .92, pixel * .3);
  }
  float cover = 1. - smoothstep(pixel * .3, pixel * 1.3, closest);
  if (cover <= 0.) discard;

  vec3 p = from + way * at;
  vec2 e = vec2(1., -1.) * .006;
  vec3 n = normalize(e.xyy * solid(p + e.xyy) + e.yyx * solid(p + e.yyx) + e.yxy * solid(p + e.yxy) + e.xxx * solid(p + e.xxx));
  vec3 paint = texture(u_colour, vec2(p.x, -p.y) * .5 + .5).rgb;
  paint = pow(paint, vec3(2.2));
  float face = smoothstep(.5, .95, abs(n.z));

  vec3 N = u_turn * n;
  vec3 V = -normalize(u_turn * way);
  vec3 L = normalize(vec3(-.45, .75, .75));
  float lit = max(dot(N, L), 0.);
  float front = max(N.z, 0.);
  vec3 c = paint * (mix(.42, .5, face) + lit * .5 + front * .16) + paint * u_page * .12;
  vec3 H = normalize(L + V);
  float fresnel = pow(1. - max(dot(N, V), 0.), 4.);
  c += room(reflect(-V, N)) * (.045 + .4 * fresnel);
  c += pow(max(dot(N, H), 0.), 70.) * .45;
  c = c / (1. + max(c - .82, 0.) * .55);
  o = vec4(pow(c, vec3(1. / 2.2)) * cover, cover);
}`;

type Matrix = number[];
const times = (a: Matrix, b: Matrix) =>
  a.map((_, index) => {
    const row = Math.floor(index / 3);
    const column = index % 3;
    return a[row * 3] * b[column] + a[row * 3 + 1] * b[column + 3] + a[row * 3 + 2] * b[column + 6];
  });
const aboutX = (r: number) => [1, 0, 0, 0, Math.cos(r), -Math.sin(r), 0, Math.sin(r), Math.cos(r)];
const aboutY = (r: number) => [Math.cos(r), 0, Math.sin(r), 0, 1, 0, -Math.sin(r), 0, Math.cos(r)];
const aboutZ = (r: number) => [Math.cos(r), -Math.sin(r), 0, Math.sin(r), Math.cos(r), 0, 0, 0, 1];

/** Lean, then spin, then tumble; by column, the way the shader wants it. */
export const pose = (tumble: number, spin: number, lean: number) => {
  const m = times(aboutX(tumble), times(aboutY(spin), aboutZ(lean)));
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
};
