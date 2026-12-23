/**
 * GPU side of the particle portrait. Positions are in frame pixels: the
 * 770 by 712 box the artwork was drawn in, y pointing down.
 */

/** Where a dot belongs right now, given how he is standing. */
const HOME = `
uniform highp sampler2D u_relief; // depth over 256, and how firmly the outline holds
uniform mat3 u_head;        // which way his head is turned
uniform vec4 u_body;        // sine and cosine of the shoulders' turn, the neck's sine, breath
uniform float u_lean;       // sideways, at the top of the frame
const vec2 FRAME = vec2(770., 712.);
const vec2 GRID = vec2(110., 102.);
const vec2 PIVOT = vec2(384., 395.);
const float LENS = 1900.;

vec2 relief(vec2 p) {
  return textureLod(u_relief, (p / (FRAME - 1.) * (GRID - 1.) + .5) / GRID, 0.).rg * vec2(256., 1.);
}

vec2 carried(vec2 p) {
  return vec2(u_lean * (1. - p.y / FRAME.y), -u_body.w * (1. - smoothstep(430., 700., p.y)));
}

/** A point on his head: across, down, and towards the viewer. */
vec3 turned(vec2 p) {
  vec2 r = relief(p);
  vec3 at = u_head * vec3(p - PIVOT, r.x);
  at.xy *= LENS / (LENS - (at.z - r.x));
  // Hair is round, so its outline stays put while the front of it moves.
  return vec3(mix(at.xy + PIVOT, p, r.y) + carried(p), at.z);
}

/** A point on his body, treated as a drum with a narrower one on top. */
vec2 shifted(vec2 p) {
  float neck = 1. - smoothstep(455., 590., p.y);
  float x = p.x - PIVOT.x;
  float across = x / mix(395., 108., neck);
  float deep = mix(120., 92., neck) * sqrt(max(1. - across * across, 0.));
  return p + vec2(mix(u_body.x, u_body.z, neck) * deep + (u_body.y - 1.) * x, 0.) + carried(p);
}

vec2 homeOf(vec2 p, float body) {
  return body > .5 ? shifted(p) : turned(p).xy;
}
`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec4 a_dot;   // x, y, is-body, random
in vec4 a_state; // offset from home, velocity
in vec2 a_eye;   // depth below the upper lid, and how open the eye is there
`;

/** One step of the physics, written back to a buffer rather than drawn. */
export const STEP_VERTEX = `${HEAD}${HOME}
uniform float u_dt;
uniform vec4 u_sweep;  // the pointer's path since the last step: from, to
uniform vec2 u_wind;   // pointer velocity
uniform float u_reach;
uniform vec3 u_burst;  // x, y, strength
uniform float u_fall;   // 0, or 1 plus the seconds since he let go
uniform float u_floor;
out vec4 v_state;

void main() {
  float r = a_dot.w;
  vec2 home = homeOf(a_dot.xy, a_dot.z);
  vec2 off = a_state.xy;
  vec2 vel = a_state.zw;
  vec2 pos = home + off;

  // Measured to the path, not the point, so a fast flick cannot skip him.
  vec2 path = u_sweep.zw - u_sweep.xy;
  float along = clamp(dot(pos - u_sweep.xy, path) / max(dot(path, path), 1e-4), 0., 1.);
  vec2 away = pos - (u_sweep.xy + path * along);
  float near = 1. - length(away) / u_reach;
  if (near > 0.) {
    float speed = min(length(u_wind), 2600.);
    vec2 push = normalize(away + 1e-3);
    vec2 curl = vec2(-push.y, push.x) * (r - .5);
    vel += (push * speed * 9. + u_wind * 11. + curl * speed * 9.) * near * near * u_dt * (.45 + 1.1 * r);
  }

  if (u_burst.z > 0.) {
    vec2 out_ = pos - u_burst.xy;
    float d = length(out_);
    vel += normalize(out_ + 1e-3) * u_burst.z * exp(-d * d / 42000.) * (.35 + 1.1 * r);
  }

  if (u_fall > .5) {
    // He gives way from the feet up, each dot letting go in its own time.
    float grain = fract(r * 91.7);
    float held = (1. - home.y / FRAME.y) * .55 + grain * .35;
    float loose = smoothstep(held, held + .12, u_fall - 1.);
    vel.y += mix(1500., 2600., r) * loose * u_dt;
    vel.x += (grain - .5) * 420. * loose * u_dt;
    off += vel * u_dt;
    // The heap is deepest under where he stood.
    float x = home.x + off.x - FRAME.x * .5;
    float ground = u_floor - r * 150. * exp(-x * x / 34000.) - grain * 5.;
    if (home.y + off.y > ground) {
      off.y = ground - home.y;
      vel.x = vel.x * .8 + (grain - .5) * abs(vel.y) * .22;
      vel.y *= -.2 * r;
    }
  } else {
    // Each dot comes home at its own pace, which is what draws the ribbons.
    float pull = mix(3.2, 15., r * r);
    vel += (-off * pull - vel * 1.75 * sqrt(pull)) * u_dt;
    off += vel * u_dt;
  }

  v_state = vec4(off, vel);
}`;

export const STEP_FRAGMENT = `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(0.); }`;

export const DRAW_VERTEX = `${HEAD}${HOME}
uniform sampler2DArray u_art; // his face without irises, the irises, his body
uniform vec4 u_place;         // frame origin and scale, in clip space
uniform float u_size;         // spacing between dots, in canvas pixels
uniform vec2 u_gaze;          // how far his irises have moved
uniform float u_lid;          // 0 open, 1 shut
out vec4 v_color;

const vec3 LIGHT = vec3(.5, -.45, .74);

vec4 art(vec2 p, float layer) { return textureLod(u_art, vec3(p / FRAME, layer), 0.); }

vec3 eyeOf(vec2 p, vec3 face) {
  float down = a_eye.x;
  float open = a_eye.y;
  vec4 iris = art(p - u_gaze, 1.);
  vec3 eye = face * (1. - iris.a) + iris.rgb;
  float inside = smoothstep(-.4, .6, down) * (1. - smoothstep(open - .6, open + .4, down));
  vec3 c = mix(face, eye, inside);

  // The lid is the strip of skin above the lashes, drawn down over the eye.
  float edge = open * u_lid;
  vec3 skin = art(vec2(p.x, p.y - down - 6.5), 0.).rgb * (.86 + .14 * clamp(down / max(edge, 1.), 0., 1.));
  float lid = (1. - smoothstep(edge - .6, edge + .6, down)) * smoothstep(-5.5, -4., down);
  lid *= down < 0. ? smoothstep(0., .3, u_lid) : 1.;
  c = mix(c, skin, lid);
  float lash = (1. - smoothstep(1.1, 2.4, abs(down - edge))) * smoothstep(.04, .2, u_lid);
  return mix(c, vec3(.1, .055, .045), lash);
}

void main() {
  vec2 p = a_dot.xy;
  vec4 c;
  vec2 home;
  float light = 1.;
  float facing = 1.;
  float spread = 1.;
  if (a_dot.z > .5) {
    home = shifted(p);
    c = art(p, 2.);
  } else {
    // One grid cell over and one down, to see which way this patch now faces.
    const float CELL = 7.;
    vec3 at = turned(p);
    vec3 over = (turned(p + vec2(CELL, 0.)) - at) / CELL;
    vec3 below = (turned(p + vec2(0., CELL)) - at) / CELL;
    float z = relief(p).x;
    vec3 was = normalize(vec3((z - relief(p + vec2(CELL, 0.)).x) / CELL, (z - relief(p + vec2(0., CELL)).x) / CELL, 1.));
    vec3 now = normalize(cross(over, below));
    home = at.xy;
    facing = smoothstep(.02, .22, over.x * below.y - over.y * below.x);
    spread = clamp(max(length(over.xy), length(below.xy)), 1., 1.35);
    light = clamp(1. + .5 * (dot(now, LIGHT) - dot(was, LIGHT)), .74, 1.);
    c = art(p, 0.);
    // The picture has a bright rim painted down the side of his face. Once
    // that side comes round to the front it is not a rim any more: calm it.
    float side = smoothstep(.35, 1.1, abs(was.x) / max(was.z, .1));
    float turnedIn = smoothstep(0., .3, abs(was.x) - abs(now.x));
    float bright = smoothstep(.55, .9, dot(c.rgb, vec3(.3, .59, .11)));
    c.rgb *= mix(vec3(1.), vec3(.97, .82, .7), side * turnedIn * bright);
    if (a_eye.y > 0.) c.rgb = eyeOf(p, c.rgb);
  }

  // His hair and beard are nearly the colour of the page. Lift the darks so
  // they read as strands, and let a dot in flight catch the light.
  vec3 rgb = c.rgb / max(c.a, .001);
  rgb = pow(rgb, vec3(.8)) * 1.06 + .035;
  float flight = smoothstep(60., 900., length(a_state.zw));
  rgb = mix(rgb, rgb * 1.15 + vec3(.2, .13, .07), flight);
  rgb *= mix(.965 + .07 * a_dot.w, .9 + .2 * a_dot.w, smoothstep(3., 50., length(a_state.xy))) * light;

  float a = smoothstep(.25, .8, c.a) * smoothstep(0., .5, c.a);
  a = a_dot.z > .5 ? c.a : a;
  float loose = smoothstep(3., 50., length(a_state.xy));
  a *= mix(facing, 1., loose);
  v_color = vec4(rgb * a, a);

  gl_Position = vec4(u_place.xy + (home + a_state.xy) * u_place.zw, 0., 1.);
  // Settled dots overlap so his face has no holes in it; loose ones are fine sand.
  gl_PointSize = a < .03 ? 0. : u_size * mix(2.4 * spread, 1.5 * (.82 + .36 * a_dot.w), loose);
}`;

export const DRAW_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 v_color;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - .5);
  o = v_color * (1. - smoothstep(.38, .52, d));
}`;
