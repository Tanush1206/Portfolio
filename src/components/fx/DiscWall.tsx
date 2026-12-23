import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { build, loadImage } from './gl';
import { Board, SCENES } from './wallScenes';
import type { Area } from './wallScenes';
import { SIDE, clamp, ease, smooth, whileSeen } from './whileSeen';

const VERTEX = `#version 300 es
in vec2 a_at;
void main() { gl_Position = vec4(a_at, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_state;   // r: how far each disc has turned, g: is it picked out
uniform vec2 u_size;
uniform float u_ratio;
uniform float u_pitch;
uniform vec2 u_hand;
uniform vec4 u_quiet;        // where words sit: from x, over x, from y, over y
uniform float u_hush;
out vec4 o;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_size.y * u_ratio - gl_FragCoord.y) / u_ratio;
  vec2 cell = floor(p / u_pitch);
  vec2 q = p / u_pitch - cell - .5;
  vec2 s = texelFetch(u_state, ivec2(cell), 0).rg;
  float px = 1. / (u_pitch * u_ratio);

  // Every disc hangs on a slanted pin and turns about it.
  float turn = s.r * 3.14159;
  float open = cos(turn), lean = sin(turn);
  vec2 d = vec2(q.x + q.y, q.y - q.x) * .7071;
  float r = .435;
  float thin = max(abs(open), .07);
  float disc = length(vec2(d.x, d.y / thin)) - r;
  float edge = px * 1.4 / thin;
  float on = 1. - smoothstep(-edge, edge, disc);

  // The plate behind, with a shadow that swings as the disc does.
  vec2 off = d - vec2(.0, .09 * lean + .03);
  float shade = 1. - smoothstep(-.12, .1, length(vec2(off.x, off.y / max(thin, .3))) - r);
  float glow = exp(-dot(p - u_hand, p - u_hand) / 52000.);
  vec3 plate = vec3(.052, .052, .06) * (1. + glow * .8);
  plate *= 1. - shade * .55;
  plate += .02 * smoothstep(.47, .5, max(abs(q.x), abs(q.y)));

  bool front = open < 0.;
  vec3 dark = vec3(.082, .082, .092) + glow * .035;
  vec3 light = mix(vec3(.62, .62, .64), vec3(1.), step(.5, s.g));
  vec3 face = front ? light : dark;
  // Light from the upper left, plus a flash as the edge comes round.
  float lit = .84 + .16 * abs(open) + lean * .55 * (front ? .3 : 1.6) * clamp(.5 - d.y, 0., 1.);
  lit += (hash(cell) - .5) * (front ? .07 : .22);
  face *= lit * (1. - .16 * smoothstep(-.1, 0., disc));
  if (front) face *= .93 + glow * .1;

  vec3 c = mix(plate, face, on);
  float quiet = smoothstep(u_quiet.x + u_quiet.y, u_quiet.x, p.x) * smoothstep(u_quiet.z, u_quiet.z + u_quiet.w, p.y);
  c = mix(c, vec3(.067, .067, .078), quiet * u_hush);
  o = vec4(c, 1.);
}`;

/** Seconds each picture stays up when a block has several. */
const EACH = 5.5;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * A wall of small discs, dark on one face and light on the other, that turn
 * over to make pictures: the way station and stadium boards used to. It stays
 * put while `children` scrolls over it, and shows the scene named by the
 * `data-beat` of whichever block is in the middle of the screen, or goes
 * round them if it names several. Anything marked `data-words` fades at the edges.
 *
 * The pointer turns over whatever it passes.
 */
const DiscWall = ({ title, children }: { title: string; children: ReactNode }) => {
  const bandRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [plain, setPlain] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    const canvas = canvasRef.current;
    if (reduced || !band || !canvas) return undefined;
    const gl = canvas.getContext('webgl2', { antialias: false });
    if (!gl) {
      setPlain(true);
      return undefined;
    }
    let made;
    try {
      made = build(gl, VERTEX, FRAGMENT);
    } catch {
      setPlain(true);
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
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    const blocks = [...band.querySelectorAll<HTMLElement>('[data-beat]')];
    const words = [...band.querySelectorAll<HTMLElement>('[data-words]')];
    const hand = { x: -999, y: -999, lastX: -999, lastY: -999 };
    let width = 0;
    let tall = 0;
    let pitch = 10;
    let board = new Board(1, 1);
    let face = new Uint8Array(1);
    let turn = new Float32Array(1);
    let wait = new Float32Array(1);
    let goal = new Uint8Array(1);
    let tint = new Uint8Array(1);
    let poked = new Float32Array(1);
    let packed = new Uint8Array(2);
    let him: HTMLImageElement | null = null;

    /** His face in on and off, by the old newspaper trick, with a light behind him. */
    const dither = () => {
      face = new Uint8Array(board.cols * board.rows);
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      if (!him || !pen) return;
      const wide = SIDE.matches;
      // The light stays clear of the bar along the top.
      const h = Math.round(wide ? (board.rows - 84 / pitch) / 1.08 : board.rows * 0.56);
      const w = Math.round(h * (him.naturalWidth / him.naturalHeight));
      pen.canvas.width = board.cols;
      pen.canvas.height = board.rows;
      pen.drawImage(him, Math.round((board.cols - w) / 2), board.rows - h + Math.round(h * 0.03), w, h);
      const halo = { x: board.cols / 2, y: board.rows - h * 0.52, r: Math.min(h * 0.56, board.cols * 0.48) };
      const { data } = pen.getImageData(0, 0, board.cols, board.rows);
      for (let n = 0; n < face.length; n += 1) {
        const alpha = data[n * 4 + 3] / 255;
        const grey = (data[n * 4] * 0.35 + data[n * 4 + 1] * 0.5 + data[n * 4 + 2] * 0.15) / 255;
        const x = n % board.cols;
        const y = Math.floor(n / board.cols);
        const behind = Math.hypot(x - halo.x, y - halo.y) < halo.r ? 1 : 0;
        const level = clamp((grey - 0.17) * 1.75) * alpha + behind * (1 - alpha);
        if (level > (BAYER[(y % 4) * 4 + (x % 4)] + 0.7) / 16.6) face[n] = 1;
      }
    };

    const measure = () => {
      width = canvas.clientWidth;
      tall = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(tall * ratio);
      pitch = clamp(width / 156, 6, 14);
      const cols = Math.ceil(width / pitch);
      const rows = Math.ceil(tall / pitch);
      if (cols !== board.cols || rows !== board.rows) {
        board = new Board(cols, rows);
        const count = cols * rows;
        turn = new Float32Array(count);
        wait = new Float32Array(count);
        goal = new Uint8Array(count);
        tint = new Uint8Array(count);
        poked = new Float32Array(count);
        packed = new Uint8Array(count * 2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, cols, rows, 0, gl.RG, gl.UNSIGNED_BYTE, null);
        dither();
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at('u_size'), width, tall);
      gl.uniform1f(at('u_ratio'), ratio);
      gl.uniform1f(at('u_pitch'), pitch);
      if (SIDE.matches) gl.uniform4f(at('u_quiet'), width * 0.4, width * 0.14, -2, 1);
      else gl.uniform4f(at('u_quiet'), width * 9, 1, tall * 0.44, tall * 0.1);
    };
    const shape = new ResizeObserver(measure);
    shape.observe(canvas);
    measure();
    let gone = false;
    loadImage('/character/center.webp').then(
      (image) => {
        if (gone) return;
        him = image;
        dither();
      },
      () => undefined,
    );

    /** The opening: the title, then him, then the title again. */
    const opening = (t: number) => {
      const { cols, rows } = board;
      if (him && t % 8.4 > 4.6) {
        board.cells.set(face);
        return;
      }
      const size = Math.max(Math.floor((cols * (SIDE.matches ? 0.8 : 0.96)) / (title.length * 6 - 1)), 1);
      board.words(title, Math.round(cols / 2), Math.round(rows * (SIDE.matches ? 0.44 : 0.34)) - Math.round(size * 3.5), size);
    };

    let block = '';
    let arrived = 0;
    let beat = '';
    let began = 0;
    let clock = 0;
    let drawnAt = -1;
    let hush = 0;
    const stop = whileSeen(band, (dt) => {
      clock += dt;
      const centre = window.innerHeight * 0.52;
      let now = blocks[0]?.dataset.beat ?? '';
      const wide = SIDE.matches;
      // Read every block before moving any words.
      const boxes = blocks.map((block) => block.getBoundingClientRect());
      const texts = words.map((node) => node.getBoundingClientRect());
      boxes.forEach((box, n) => {
        if (box.top <= centre) now = blocks[n].dataset.beat ?? now;
      });
      words.forEach((node, n) => {
        const box = texts[n];
        const from = box.top + box.height / 2;
        const shown = wide
          ? clamp((window.innerHeight * 0.99 - from) / (window.innerHeight * 0.13)) * clamp((from + box.height * 0.3) / (window.innerHeight * 0.26))
          : clamp((box.top - window.innerHeight * 0.41) / (window.innerHeight * 0.06));
        node.style.opacity = shown.toFixed(3);
        node.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
      });
      if (now !== block) {
        block = now;
        arrived = clock;
      }
      const scenes = block.split(' ');
      const scene = scenes[Math.floor((clock - arrived) / EACH) % scenes.length];
      const changed = scene !== beat;
      if (changed) {
        beat = scene;
        began = clock;
      }
      hush += ((beat === 'opening' ? 0 : 1) - hush) * ease(dt, 0.25);

      // The picture itself steps along, like the machine it is.
      const frame = Math.floor((clock - began) * 13);
      if (changed || frame !== drawnAt) {
        drawnAt = frame;
        const t = frame / 13;
        board.cells.fill(0);
        const { cols, rows } = board;
        const area: Area = wide
          ? { x: Math.round(cols * 0.55), y: Math.round(rows * 0.14), w: Math.round(cols * 0.4), h: Math.round(rows * 0.76) }
          : { x: 2, y: Math.round(82 / pitch), w: cols - 4, h: Math.round(rows * 0.42 - 82 / pitch) };
        if (beat === 'opening') opening(t);
        else SCENES[beat]?.(board, area, t);
        for (let n = 0; n < goal.length; n += 1) {
          const next = board.cells[n];
          if (next !== goal[n]) {
            // A change of picture sweeps across; small moves inside one do not.
            const col = n % cols;
            wait[n] = t < 0.1 ? (col / cols) * 0.42 + Math.random() * 0.14 : Math.random() * 0.03;
          }
          goal[n] = next;
          if (next > 0) tint[n] = next === 2 ? 255 : 0;
        }
      }

      // Whatever the pointer brushed since last time.
      if (hand.x > -900) {
        const steps = Math.max(Math.ceil(Math.hypot(hand.x - hand.lastX, hand.y - hand.lastY) / pitch), 1);
        const reach = 3.1;
        for (let step = 0; step < Math.min(steps, 90); step += 1) {
          const k = (step + 1) / steps;
          const x = (hand.lastX + (hand.x - hand.lastX) * k) / pitch - 0.5;
          const y = (hand.lastY + (hand.y - hand.lastY) * k) / pitch - 0.5;
          if (hand.lastX < -900 || (hand.x === hand.lastX && hand.y === hand.lastY)) break;
          for (let row = Math.floor(y - reach); row <= y + reach; row += 1) {
            for (let col = Math.floor(x - reach); col <= x + reach; col += 1) {
              if (col < 0 || row < 0 || col >= board.cols || row >= board.rows) continue;
              if (Math.hypot(col - x, row - y) < reach) poked[row * board.cols + col] = 0.5 + Math.random() * 0.35;
            }
          }
        }
        hand.lastX = hand.x;
        hand.lastY = hand.y;
      }

      const pace = dt / 0.17;
      for (let n = 0; n < turn.length; n += 1) {
        if (poked[n] > 0) poked[n] -= dt;
        if (wait[n] > 0) wait[n] -= dt;
        else {
          const want = (goal[n] > 0) !== poked[n] > 0 ? 1 : 0;
          if (turn[n] < want) turn[n] = Math.min(turn[n] + pace, 1);
          else if (turn[n] > want) turn[n] = Math.max(turn[n] - pace, 0);
        }
        packed[n * 2] = smooth(turn[n]) * 255;
        packed[n * 2 + 1] = tint[n];
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, board.cols, board.rows, gl.RG, gl.UNSIGNED_BYTE, packed);
      gl.uniform2f(at('u_hand'), hand.x, hand.y);
      gl.uniform1f(at('u_hush'), hush * (wide ? 0.94 : 1));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });

    const onMove = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      hand.x = event.clientX - box.left;
      hand.y = event.clientY - box.top;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      gone = true;
      stop();
      shape.disconnect();
      window.removeEventListener('pointermove', onMove);
      words.forEach((node) => node.removeAttribute('style'));
    };
  }, [reduced, title]);

  const flat = plain || reduced;
  return (
    <section ref={bandRef} data-theme="dark" data-band="" data-flat={flat || undefined} className="section group/wall">
      {!flat && (
        <div aria-hidden="true" className="sticky top-0 h-[100svh] overflow-hidden">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        </div>
      )}
      <div className={flat ? '' : 'relative -mt-[100svh]'}>{children}</div>
    </section>
  );
};

export default DiscWall;
