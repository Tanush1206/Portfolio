import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { build, loadImage } from './gl';
import { clamp, ease, whileSeen } from './whileSeen';

/** The most cards that are ever near the screen at once. */
const MOST = 14;

const VERTEX = `#version 300 es
in vec2 a_at;
void main() { gl_Position = vec4(a_at, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 u_size;
uniform float u_ratio;
uniform float u_time;
uniform float u_rush;            // how fast the page is moving
uniform vec2 u_hand;
uniform int u_count;
uniform vec4 u_card[${MOST}];    // middle and half size
uniform vec4 u_glow[${MOST}];    // colour and strength
uniform vec3 u_mood;             // the colours on screen, averaged
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 19.) * .15; }

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_size.y * u_ratio - gl_FragCoord.y) / u_ratio;
  // The wall is liquid: it swirls on its own, and parts round the pointer.
  vec2 q = p / 420.;
  vec2 flow = vec2(cloud(q + vec2(u_time * .06, 0.)), cloud(q + vec2(5.2, u_time * .05))) - .5;
  flow += .6 * (vec2(cloud(q * 2. + flow * 2.4 + u_time * .04), cloud(q * 2. - flow * 2.4 + 9.)) - .5);
  vec2 away = p - u_hand;
  float near = exp(-dot(away, away) / 26000.);
  vec2 bent = p + flow * (190. + u_rush * 160.) + normalize(away + .01) * near * 70.;

  vec3 light = vec3(0.);
  float total = 0.;
  for (int i = 0; i < u_count; i++) {
    vec2 d = abs(bent - u_card[i].xy) - u_card[i].zw * .72;
    float far = length(max(d, 0.));
    float w = exp(-far / 118.) * u_glow[i].a;
    light += u_glow[i].rgb * w;
    total += w;
  }
  vec3 hue = light / max(total, .001);
  vec3 c = u_mood * .2 + vec3(.02, .02, .03);
  c = mix(c, hue * .8, clamp(total * .85, 0., 1.));
  // Bright rims where the light folds over itself.
  float level = total * 3.2 + flow.x * 2.6 + u_time * .05;
  float fold = abs(fract(level) - .5) * 2.;
  float width = fwidth(level) * 2.;
  c += (hue + .25) * smoothstep(1. - width * 1.1, 1., fold) * .2 * clamp(1.2 - width * 3., 0., 1.);
  c *= .78 + .44 * cloud(bent / 190. + u_time * .05);
  c += near * hue * .16;
  c += (hash(gl_FragCoord.xy + fract(u_time) * 60.) - .5) * .045;
  o = vec4(c, 1.);
}`;

/** The colour a picture is remembered by, rather than its average. */
const memorable = (image: HTMLImageElement): [number, number, number] => {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!pen) return [0.6, 0.6, 0.7];
  pen.canvas.width = 32;
  pen.canvas.height = 32;
  pen.drawImage(image, 0, 0, 32, 32);
  const { data } = pen.getImageData(0, 0, 32, 32);
  const bins = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (let n = 0; n < data.length; n += 4) {
    const [r, g, b] = [data[n] / 255, data[n + 1] / 255, data[n + 2] / 255];
    const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
    const strength = high - low;
    if (strength < 0.12) continue;
    const hue = high === r ? ((g - b) / strength + 6) % 6 : high === g ? (b - r) / strength + 2 : (r - g) / strength + 4;
    const bin = bins[Math.floor(hue * 2) % 12];
    const weight = strength ** 1.5;
    [r, g, b].forEach((value, k) => (bin[k] += value * weight));
    bin[3] += weight;
  }
  const best = bins.reduce((a, b) => (b[3] > a[3] ? b : a));
  // Black ink on white paper has no colour to give; it gets cool daylight.
  if (best[3] < 2) return [0.62, 0.7, 0.86];
  return [best[0] / best[3], best[1] / best[3], best[2] / best[3]];
};

/**
 * A wall behind a grid of cards that takes its light from them. Anything
 * marked `data-glow="<picture>"` throws that picture's own colour on it, and
 * whichever one the pointer is on floods the room.
 */
const GlowWall = ({ children }: { children: ReactNode }) => {
  const bandRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { antialias: false });
    if (!band || !canvas || !gl) return undefined;
    let made;
    try {
      made = build(gl, VERTEX, FRAGMENT);
    } catch {
      return undefined;
    }
    const { program, at } = made;
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const slot = gl.getAttribLocation(program, 'a_at');
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);

    const colours = new Map<string, [number, number, number]>();
    const strengths = new WeakMap<Element, number>();
    const mood = [0.24, 0.2, 0.34];
    const hand = { x: -999, y: -999 };
    let over: Element | null = null;
    let clock = 0;
    let rush = 0;
    let lastY = window.scrollY;
    const cards = new Float32Array(MOST * 4);
    const glows = new Float32Array(MOST * 4);

    const draw = (dt: number) => {
      clock += dt;
      // Soft light has no detail to lose, so it is drawn small.
      const ratio = 0.6;
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      const moved = dt > 0 ? Math.abs(window.scrollY - lastY) / dt / 2600 : 0;
      lastY = window.scrollY;
      rush += (clamp(moved) - rush) * ease(dt, 0.2);

      const frame = canvas.getBoundingClientRect();
      const wanted = [0, 0, 0, 0];
      let count = 0;
      band.querySelectorAll<HTMLElement>('[data-glow]').forEach((card) => {
        if (count >= MOST) return;
        const box = card.getBoundingClientRect();
        if (box.bottom < frame.top - 300 || box.top > frame.bottom + 300) return;
        const colour = colours.get(card.dataset.glow ?? '');
        if (!colour) return;
        const goal = over === null ? 1 : over === card ? 3.4 : 0.22;
        const now = strengths.get(card) ?? 0;
        const next = now + (goal - now) * (dt === 0 ? 1 : ease(dt, 0.28));
        strengths.set(card, next);
        cards.set([box.left + box.width / 2 - frame.left, box.top + box.height / 2 - frame.top, box.width / 2, box.height / 2], count * 4);
        glows.set([...colour, next], count * 4);
        colour.forEach((value, k) => (wanted[k] += value * next));
        wanted[3] += next;
        count += 1;
      });
      if (wanted[3] > 0) [0, 1, 2].forEach((k) => (mood[k] += (wanted[k] / wanted[3] - mood[k]) * (dt === 0 ? 1 : ease(dt, 0.5))));

      gl.uniform2f(at('u_size'), width, height);
      gl.uniform1f(at('u_ratio'), ratio);
      gl.uniform1f(at('u_time'), clock);
      gl.uniform1f(at('u_rush'), rush);
      gl.uniform2f(at('u_hand'), hand.x, hand.y);
      gl.uniform1i(at('u_count'), count);
      gl.uniform4fv(at('u_card'), cards);
      gl.uniform4fv(at('u_glow'), glows);
      gl.uniform3f(at('u_mood'), mood[0], mood[1], mood[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let gone = false;
    const pictures = new Set([...band.querySelectorAll<HTMLElement>('[data-glow]')].map((card) => card.dataset.glow ?? ''));
    pictures.forEach((src) => {
      loadImage(src).then(
        (image) => {
          if (gone) return;
          colours.set(src, memorable(image));
          if (reduced) draw(0);
        },
        () => undefined,
      );
    });

    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      hand.x = event.clientX - box.left;
      hand.y = event.clientY - box.top;
      over = event.pointerType === 'touch' ? null : (event.target as Element | null)?.closest?.('[data-glow]') ?? null;
    };
    const redraw = () => draw(0);
    if (reduced) window.addEventListener('scroll', redraw, { passive: true });
    else window.addEventListener('pointermove', onMove, { passive: true });
    const stop = reduced ? () => undefined : whileSeen(band, draw);
    draw(0);
    return () => {
      gone = true;
      stop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', redraw);
    };
  }, [reduced]);

  return (
    <div
      ref={bandRef}
      // Two of the colours standing still, for a browser that cannot run the wall.
      className="relative bg-[radial-gradient(60%_30%_at_0%_30%,#6b3a2a,transparent),radial-gradient(60%_30%_at_100%_60%,#2c5a50,transparent)]"
    >
      <div aria-hidden="true" className="absolute inset-0">
        <canvas ref={canvasRef} className="sticky top-0 block h-[100svh] w-full" />
      </div>
      {/* Out of the tunnel's dark, and back into the footer's. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-bg to-transparent" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-bg to-transparent" />
      <div className="relative">{children}</div>
    </div>
  );
};

export default GlowWall;
