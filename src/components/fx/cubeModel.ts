/** Three-by-three rotation matrices, written row by row. */
export type Matrix = number[];
export type Axis = 'x' | 'y';

export const times = (a: Matrix, b: Matrix): Matrix =>
  a.map((_, index) => {
    const row = Math.floor(index / 3) * 3;
    const column = index % 3;
    return a[row] * b[column] + a[row + 1] * b[column + 3] + a[row + 2] * b[column + 6];
  });

export const turn = (axis: Axis | 'z', angle: number): Matrix => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 'x') return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 'y') return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
export const apply = (m: Matrix, [x, y, z]: number[]) => [
  m[0] * x + m[1] * y + m[2] * z,
  m[3] * x + m[4] * y + m[5] * z,
  m[6] * x + m[7] * y + m[8] * z,
];
/** By column, the way WebGL wants it. */
export const forGl = (m: Matrix) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Which way the cube is turned to bring up each project after the first. */
export const MOVES: { axis: Axis; angle: number }[] = [
  { axis: 'y', angle: -Math.PI / 2 },
  { axis: 'x', angle: Math.PI / 2 },
  { axis: 'y', angle: -Math.PI / 2 },
];

/** How the solved cube stands at each project. */
export const STANDS = MOVES.reduce<Matrix[]>(
  (stands, { axis, angle }) => [...stands, times(turn(axis, angle), stands[stands.length - 1])],
  [turn('y', 0)],
);

/**
 * For each of the six faces: which way it points, and which way is right and
 * up on it, so that its poster is upright when its turn comes.
 */
export const FACES = (() => {
  const faces = STANDS.map((m) => ({ out: m.slice(6, 9), right: m.slice(0, 3), up: m.slice(3, 6) }));
  const taken = faces.map(({ out }) => out.map(Math.round).join());
  [
    { out: [1, 0, 0], right: [0, 0, -1], up: [0, 1, 0] },
    { out: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0] },
    { out: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1] },
    { out: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1] },
    { out: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0] },
    { out: [0, 0, -1], right: [-1, 0, 0], up: [0, 1, 0] },
  ].forEach((face) => {
    if (!taken.some((name) => name.split(',').every((value, axis) => Number(value) === face.out[axis]))) faces.push(face);
  });
  return faces;
})();

/** Position and normal, six floats a corner. */
export const FLOATS = 6;

/** A cube with rounded edges, two units across. */
export const brick = (round: number) => {
  const lines = [-1, -1 + round * 0.3, -1 + round, 1 - round, 1 - round * 0.3, 1];
  const out: number[] = [];
  const corner = (p: number[]) => {
    const inner = p.map((value) => Math.min(Math.max(value, -1 + round), 1 - round));
    const away = p.map((value, axis) => value - inner[axis]);
    const length = Math.hypot(...away) || 1;
    const n = away.map((value) => value / length);
    out.push(...inner.map((value, axis) => value + n[axis] * round), ...n);
  };
  [0, 1, 2].forEach((axis) =>
    [-1, 1].forEach((side) => {
      const at = (u: number, v: number) => {
        const p = [0, 0, 0];
        p[axis] = side;
        p[(axis + 1) % 3] = u;
        p[(axis + 2) % 3] = v;
        return p;
      };
      for (let i = 0; i < lines.length - 1; i += 1) {
        for (let j = 0; j < lines.length - 1; j += 1) {
          const quad = [at(lines[i], lines[j]), at(lines[i + 1], lines[j]), at(lines[i + 1], lines[j + 1]), at(lines[i], lines[j + 1])];
          [0, 1, 2, 0, 2, 3].forEach((index) => corner(quad[index]));
        }
      }
    }),
  );
  return new Float32Array(out);
};

export const CUBE_VERTEX = `#version 300 es
in vec3 a_at;
in vec3 a_normal;
uniform mat3 u_turn;    // cube to world
uniform mat3 u_own;     // this brick's private tumble
uniform vec3 u_brick;   // its place in the cube, in bricks
uniform vec3 u_off;     // how far it has been thrown
uniform vec3 u_centre;  // where the cube is
uniform vec2 u_view;    // aspect, and size of the cube
out vec3 v_local;
out vec3 v_normal;
out vec3 v_world;
const float EYE = 15.;

void main() {
  v_local = a_at;
  vec3 at = u_turn * (u_own * a_at * .985 + u_brick * 2.) + u_off;
  v_normal = u_turn * u_own * a_normal;
  vec3 seen = at * u_view.y;
  v_world = at;
  float w = (EYE * u_view.y - seen.z) / (EYE * u_view.y);
  gl_Position = vec4((seen.x) / u_view.x + u_centre.x * w, seen.y + u_centre.y * w, -seen.z * .02 * w, w);
}`;

export const CUBE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec3 v_local;
in vec3 v_normal;
in vec3 v_world;
uniform sampler2DArray u_posters;
uniform vec3 u_brick;
uniform vec3 u_out[6];
uniform vec3 u_right[6];
uniform vec3 u_up[6];
out vec4 o;

void main() {
  vec3 size = abs(v_local);
  vec3 side = size.x > size.y && size.x > size.z ? vec3(sign(v_local.x), 0., 0.)
            : size.y > size.z ? vec3(0., sign(v_local.y), 0.) : vec3(0., 0., sign(v_local.z));
  vec3 paint = vec3(.012);
  float gloss = .3;
  if (dot(u_brick, side) > .5) {
    for (int i = 0; i < 6; i++) {
      if (dot(side, u_out[i]) < .5) continue;
      vec2 tile = vec2(dot(v_local, u_right[i]), dot(v_local, u_up[i]));
      // Sliced, not cropped: nothing is lost in the gaps between tiles.
      vec2 all_ = tile / .885 + vec2(dot(u_brick, u_right[i]), dot(u_brick, u_up[i])) * 2.;
      vec2 edge = abs(tile) - .72;
      float d = length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.) - .16;
      float on = 1. - smoothstep(-fwidth(d), fwidth(d), d);
      vec3 poster = texture(u_posters, vec3(all_.x / 6. + .5, .5 - all_.y / 6., float(i))).rgb;
      paint = mix(paint, pow(poster, vec3(2.2)), on);
      gloss = mix(gloss, .16, on);
    }
  }
  vec3 N = normalize(v_normal);
  vec3 V = normalize(vec3(0., 0., 15.) - v_world);
  vec3 L = normalize(vec3(-.4, .75, .8));
  float lit = max(dot(N, L), 0.);
  vec3 c = paint * (.47 + .64 * lit);
  vec3 r = reflect(-V, N);
  float box = smoothstep(.5, .8, r.y) + smoothstep(.12, 0., abs(r.x + .75)) * .7;
  float fresnel = pow(1. - max(dot(N, V), 0.), 4.);
  c += box * gloss * (.18 + fresnel);
  c += pow(max(dot(N, normalize(L + V)), 0.), 60.) * gloss * .9;
  o = vec4(pow(c, vec3(1. / 2.2)), 1.);
}`;
