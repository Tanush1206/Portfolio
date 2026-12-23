import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { build, loadImage } from './gl';
import { clamp } from './whileSeen';
import { DRAW_FRAGMENT, DRAW_VERTEX, STEP_FRAGMENT, STEP_VERTEX } from './portraitShaders';

const FILES = ['face', 'iris', 'body'];

const FRAME_W = 770;
const FRAME_H = 712;
/** Matches depth.bin: his head as a height map, one point every 7 pixels. */
const GRID_W = 110;
const GRID_H = 102;
/** The point he looks from, and how far off the page he thinks it is. */
const EYES = { x: 383, y: 265, depth: 720 };
/** The furthest his head goes, in radians: aside, up, down. */
const REACH = { yaw: 0.34, up: 0.19, down: 0.19 };
/** Seconds without a pointer before his attention starts to wander. */
const BORED = 4;

/** Upper and lower lids, as points along each: the page's left eye, its right. */
const LIDS = [
  {
    upper: [281.7, 274, 285.5, 266.5, 290.5, 261, 296.5, 255.8, 302.5, 252.3, 308.5, 250.3, 318.5, 249.3, 328.5, 250.5, 334.5, 253.7, 339.5, 258.5, 344.5, 265, 348.3, 272.5],
    lower: [281.7, 275, 286.5, 278.5, 294.5, 280.5, 304.5, 281.3, 314.5, 281.3, 324.5, 280.5, 334.5, 278.9, 342.5, 276.3, 348.3, 273.5],
  },
  {
    upper: [417.7, 273, 420.5, 266.5, 424.5, 260.5, 429.5, 255, 435.5, 251.5, 443.5, 249.5, 451.5, 249.1, 459.5, 250.5, 467.5, 253.5, 474.5, 258, 480.5, 264, 484.5, 270.5, 485.7, 274.1],
    lower: [417.7, 273.8, 426.5, 276.5, 435.5, 278.8, 445.5, 280.5, 455.5, 281.5, 465.5, 281.5, 474.5, 280, 481.5, 277.1, 485.7, 274.9],
  },
];

const heightOf = (line: number[], x: number) => {
  for (let i = 2; i < line.length; i += 2) {
    if (x <= line[i]) {
      const share = (x - line[i - 2]) / (line[i] - line[i - 2]);
      return line[i - 1] + (line[i + 1] - line[i - 1]) * share;
    }
  }
  return line[line.length - 1];
};

/** How far a point is below the upper lid, and how open the eye is there. */
const lidAt = (x: number, y: number) => {
  const eye = LIDS.find(({ upper }) => x > upper[0] && x < upper[upper.length - 2]);
  if (!eye) return [0, 0];
  const top = heightOf(eye.upper, x);
  const open = heightOf(eye.lower, x) - top;
  return y > top - 7 && y < top + open + 3 ? [y - top, open] : [0, 0];
};

const alphaOf = (image: HTMLImageElement) => {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2d canvas unavailable');
  context.drawImage(image, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  return (x: number, y: number) => {
    const column = Math.min(width - 1, Math.floor((x / FRAME_W) * width));
    const row = Math.min(height - 1, Math.floor((y / FRAME_H) * height));
    return data[(row * width + column) * 4 + 3] / 255;
  };
};

const DOT = 6;

/**
 * A jittered grid of dots over the body, then over the head on top of it.
 * The head is laid down from the back forwards, so that when it turns the
 * near cheek covers the far one.
 */
const scatterDots = (
  body: HTMLImageElement,
  head: HTMLImageElement,
  gap: number,
  depthAt: (x: number, y: number) => number,
) => {
  const layers = [alphaOf(body), alphaOf(head)].map((alpha, layer) => {
    const dots: number[][] = [];
    let row = 0;
    for (let y = gap / 2; y < FRAME_H; y += gap * 0.87, row += 1) {
      for (let x = (row % 2) * gap * 0.5; x < FRAME_W; x += gap) {
        const px = x + (Math.random() - 0.5) * gap * 0.5;
        const py = y + (Math.random() - 0.5) * gap * 0.5;
        if (px < 0 || py < 0 || px >= FRAME_W || py >= FRAME_H) continue;
        if (alpha(px, py) <= (layer === 0 ? 0.04 : 0.3)) continue;
        const eye = layer === 0 ? [0, 0] : lidAt(px, py);
        dots.push([px, py, layer === 0 ? 1 : 0, Math.random(), ...eye]);
        // Skin on a slope opens up as he turns. Fill it with more dots ahead
        // of time, or the ones there have to grow and he turns to mosaic.
        const slope = layer === 0 ? 0 : Math.abs(depthAt(px + 7, py) - depthAt(px - 7, py)) * (256 / 14);
        for (let extra = slope * 1.6; extra > Math.random(); extra -= 1) {
          const sx = px + (Math.random() - 0.5) * gap;
          const sy = py + (Math.random() - 0.5) * gap;
          if (alpha(sx, sy) > 0.3) dots.push([sx, sy, 0, Math.random(), ...lidAt(sx, sy)]);
        }
      }
    }
    if (layer === 1) {
      const depths = new Map(dots.map((dot) => [dot, depthAt(dot[0], dot[1])]));
      dots.sort((one, other) => (depths.get(one) ?? 0) - (depths.get(other) ?? 0));
    }
    return dots;
  });
  return new Float32Array(layers.flat(2));
};

/** Something with weight: it gathers speed, and it takes time to stop. */
const spring = (stiffness: number, damping = 1) => {
  const state = { at: 0, speed: 0 };
  return {
    state,
    step: (goal: number, dt: number) => {
      state.speed += ((goal - state.at) * stiffness * stiffness - state.speed * 2 * damping * stiffness) * dt;
      state.at += state.speed * dt;
      return state.at;
    },
  };
};

const limit = (value: number, most: number) => most * Math.tanh(value / most);

/**
 * The character, drawn as tens of thousands of dots. He turns to follow the
 * pointer, blows apart where it sweeps through him, and settles back.
 *
 * There is only one picture of him. Each dot of it has a depth, so turning
 * his head is a rotation in space and never a change of drawing. His eyes get
 * there first, his head follows with some weight to it, and his shoulders
 * come round last. The physics runs on the GPU.
 *
 * The canvas fills `stage`, so dots can fly past the box he is laid out in.
 * Without WebGL 2, or with reduced motion, he is a still image instead.
 */
const ParticlePortrait = ({
  stage,
  fallen = false,
  className = '',
}: {
  stage: RefObject<HTMLElement>;
  /** While true he loses his grip and pours onto the stage floor. */
  fallen?: boolean;
  className?: string;
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallenRef = useRef(fallen);
  const wakeRef = useRef<() => void>(() => undefined);
  const [still, setStill] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    fallenRef.current = fallen;
    wakeRef.current();
  }, [fallen]);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const host = stage.current;
    if (reduced || !box || !canvas || !host) return undefined;

    const context = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!context) {
      setStill(true);
      return undefined;
    }
    const gl = context;

    let raf = 0;
    let stopped = false;
    let visible = true;
    let cleanUp = () => undefined as void;

    const start = async () => {
      const [reliefData, ...images] = await Promise.all([
        fetch('/character/depth.bin').then((response) => {
          if (!response.ok) throw new Error('depth map missing');
          return response.arrayBuffer();
        }),
        ...FILES.map((name) => loadImage(`/character/${name}.webp`)),
      ]);
      if (stopped) return;

      const step = build(gl, STEP_VERTEX, STEP_FRAGMENT, 'v_state');
      const draw = build(gl, DRAW_VERTEX, DRAW_FRAGMENT);

      const texture = (unit: number, kind: number) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(kind, gl.createTexture());
        gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      };

      texture(0, gl.TEXTURE_2D_ARRAY);
      const { naturalWidth: artW, naturalHeight: artH } = images[0];
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, artW, artH, FILES.length);
      images.forEach((image, layer) => {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, artW, artH, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
      });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

      texture(1, gl.TEXTURE_2D);
      const relief = Float32Array.from(new Int16Array(reliefData), (value) => value / 32767);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, GRID_W, GRID_H, 0, gl.RG, gl.FLOAT, relief);
      const depthAt = (x: number, y: number) => {
        const column = Math.round((clamp(x, 0, FRAME_W - 1) / (FRAME_W - 1)) * (GRID_W - 1));
        const row = Math.round((clamp(y, 0, FRAME_H - 1) / (FRAME_H - 1)) * (GRID_H - 1));
        return relief[(row * GRID_W + column) * 2];
      };

      [step, draw].forEach(({ program, at }) => {
        gl.useProgram(program);
        gl.uniform1i(at('u_art'), 0);
        gl.uniform1i(at('u_relief'), 1);
      });

      // Dot spacing is chosen on screen, so a small portrait is not mush and
      // a large one is not thin.
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const drawn = box.offsetWidth / FRAME_W;
      const gap = Math.max((ratio > 1 ? 1.0 : 1.25) / drawn, 1.35);
      const dots = scatterDots(images[2], images[0], gap, depthAt);
      const count = dots.length / DOT;

      // He assembles out of a loose cloud the first time he appears.
      const state = new Float32Array(count * 4);
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const far = 90 + Math.random() * 420;
        state[i * 4] = Math.cos(angle) * far;
        state[i * 4 + 1] = Math.sin(angle) * far;
      }

      const dotBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, dots, gl.STATIC_DRAW);
      const sides = [0, 1].map(() => {
        const buffer = gl.createBuffer();
        const array = gl.createVertexArray();
        gl.bindVertexArray(array);
        gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, DOT * 4, 0);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, DOT * 4, 16);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, state, gl.DYNAMIC_COPY);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
        return { buffer, array };
      });
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      const feedback = gl.createTransformFeedback();
      let side = 0;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // What he is looking at, as angles from straight ahead.
      const target = { yaw: 0, pitch: 0 };
      const head = { yaw: spring(8.5, 0.92), pitch: spring(8.5, 0.95), roll: spring(6) };
      const torso = { yaw: spring(4.2), lean: spring(3.6) };
      const eyes = { x: 0, y: 0 };
      const attention = { until: 0, blinkAt: 2.4, clock: 0, idle: 0 };
      const pointer = { x: -9999, y: -9999, fromX: -9999, fromY: -9999, windX: 0, windY: 0 };
      const burst = { x: 0, y: 0, power: 0 };
      let falling = 0;
      let previous = performance.now();

      /** Stretch the canvas over the stage from wherever it sits inside it. */
      const fillStage = () => {
        const outer = host.getBoundingClientRect();
        const inner = canvas.offsetParent?.getBoundingClientRect() ?? outer;
        const next = [outer.left - inner.left, outer.top - inner.top, outer.width, outer.height];
        (['left', 'top', 'width', 'height'] as const).forEach((side_, index) => {
          const value = `${next[index]}px`;
          if (canvas.style[side_] !== value) canvas.style[side_] = value;
        });
      };

      /** Page coordinates into the frame he was drawn in. */
      const toFrame = (clientX: number, clientY: number) => {
        const rect = box.getBoundingClientRect();
        const scale = FRAME_W / rect.width;
        return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
      };

      /** Left alone he glances about, mostly at whoever is reading. */
      const wander = () => {
        const near = Math.random() < 0.45;
        target.yaw = near ? 0 : (Math.random() - 0.5) * 1.1;
        target.pitch = near ? 0 : (Math.random() - 0.5) * 0.5;
        attention.until = attention.clock + 1.4 + Math.random() * 2.6;
      };

      /** Decide how he is standing now, and tell both programs. */
      const stand = (dt: number) => {
        attention.clock += dt;
        attention.idle += dt;
        const { clock } = attention;
        if (pointer.x < -9000 && attention.idle > BORED && clock > attention.until) wander();

        const steer = limit(target.yaw * 0.6, REACH.yaw);
        const nod = limit(target.pitch * 0.5, target.pitch < 0 ? REACH.up : REACH.down);
        const yaw = head.yaw.step(steer, dt);
        const pitch = head.pitch.step(nod, dt);
        const roll = head.roll.step(steer * 0.07 - steer * nod * 0.35, dt);
        const shoulders = torso.yaw.step(steer * 0.26, dt);
        const lean = torso.lean.step(steer * 26, dt);
        const breath = 1.7 + 1.7 * Math.sin((clock / 4.3) * Math.PI * 2);

        // Whatever turn his head has not made yet, his eyes make up.
        const quick = 1 - Math.exp(-dt / 0.045);
        const flicker = Math.sin(clock * 1.7) * Math.sin(clock * 2.9) * 0.6;
        eyes.x += (limit((target.yaw - yaw) * 34 + flicker, 13.5) - eyes.x) * quick;
        eyes.y += (limit((target.pitch - pitch) * 28, target.pitch < 0 ? 5.5 : 7) - eyes.y) * quick;
        if (clock > attention.blinkAt + 0.24) {
          attention.blinkAt = clock + (Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.6);
        }
        const wink = clock - attention.blinkAt;
        const shut = wink < 0 ? 0 : wink < 0.08 ? wink / 0.08 : Math.max(1 - (wink - 0.1) / 0.14, 0);
        const lid = Math.max(Math.min(shut, 1) * 1.08, Math.max(eyes.y, 0) * 0.035);

        const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap((angle) => [Math.cos(angle), Math.sin(angle)]);
        // Yaw, then pitch, then roll; written out by column.
        const rows = [
          [cy, 0, sy],
          [-sy * sp, cp, cy * sp],
          [-sy * cp, -sp, cy * cp],
        ];
        const turn = [
          rows[0].map((value, index) => value * cr - rows[1][index] * sr),
          rows[0].map((value, index) => value * sr + rows[1][index] * cr),
          rows[2],
        ];
        const matrix = [0, 1, 2].flatMap((column) => turn.map((line) => line[column]));
        [step, draw].forEach(({ program, at }) => {
          gl.useProgram(program);
          gl.uniformMatrix3fv(at('u_head'), false, matrix);
          gl.uniform4f(at('u_body'), Math.sin(shoulders), Math.cos(shoulders), Math.sin(yaw * 0.45), breath);
          gl.uniform1f(at('u_lean'), lean);
        });
        gl.uniform2f(draw.at('u_gaze'), eyes.x, eyes.y);
        gl.uniform1f(draw.at('u_lid'), lid);
      };

      const frame = (now: number) => {
        raf = 0;
        // Breathing and blinking do not need every frame of a fast screen.
        if (attention.idle > 2 && !fallenRef.current && now - previous < 30) {
          if (visible) raf = requestAnimationFrame(frame);
          return;
        }
        const dt = Math.min(Math.max(now - previous, 0) / 1000, 0.034);
        previous = now;

        fillStage();
        const rect = box.getBoundingClientRect();
        const area = canvas.getBoundingClientRect();
        const width = Math.round(area.width * ratio);
        const height = Math.round(area.height * ratio);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const scale = rect.width / FRAME_W;

        const calm = Math.exp(-dt / 0.05);
        if (dt > 0) {
          const moved = pointer.fromX > -9000;
          pointer.windX = pointer.windX * calm + (moved ? ((pointer.x - pointer.fromX) / dt) * (1 - calm) : 0);
          pointer.windY = pointer.windY * calm + (moved ? ((pointer.y - pointer.fromY) / dt) * (1 - calm) : 0);
        }

        stand(dt);
        gl.useProgram(step.program);
        gl.uniform1f(step.at('u_dt'), dt);
        gl.uniform4f(step.at('u_sweep'), pointer.fromX, pointer.fromY, pointer.x, pointer.y);
        gl.uniform2f(step.at('u_wind'), pointer.windX, pointer.windY);
        gl.uniform1f(step.at('u_reach'), 118);
        gl.uniform3f(step.at('u_burst'), burst.x, burst.y, burst.power);
        falling = fallenRef.current ? (falling || 1) + dt : 0;
        gl.uniform1f(step.at('u_fall'), falling);
        gl.uniform1f(step.at('u_floor'), (Math.min(area.bottom, window.innerHeight) - rect.top) / scale - 3);
        gl.bindVertexArray(sides[side].array);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, sides[1 - side].buffer);
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.endTransformFeedback();
        gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        side = 1 - side;
        burst.power = 0;
        pointer.fromX = pointer.x;
        pointer.fromY = pointer.y;

        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(draw.program);
        gl.uniform4f(
          draw.at('u_place'),
          ((rect.left - area.left) / area.width) * 2 - 1,
          1 - ((rect.top - area.top) / area.height) * 2,
          (scale / area.width) * 2,
          (-scale / area.height) * 2,
        );
        gl.uniform1f(draw.at('u_size'), gap * scale * ratio);
        gl.bindVertexArray(sides[side].array);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.bindVertexArray(null);

        if (visible) raf = requestAnimationFrame(frame);
      };

      const wake = () => {
        attention.idle = 0;
        if (raf === 0 && visible && !stopped) {
          previous = performance.now();
          raf = requestAnimationFrame(frame);
        }
      };
      wakeRef.current = wake;

      const lookAt = (event: PointerEvent) => {
        const at = toFrame(event.clientX, event.clientY);
        target.yaw = Math.atan((at.x - EYES.x) / EYES.depth);
        target.pitch = Math.atan((at.y - EYES.y) / EYES.depth);
        return at;
      };
      const onMove = (event: PointerEvent) => {
        const at = lookAt(event);
        if (pointer.x < -9000) Object.assign(pointer, { fromX: at.x, fromY: at.y });
        pointer.x = at.x;
        pointer.y = at.y;
        wake();
      };
      const onDown = (event: PointerEvent) => {
        const at = lookAt(event);
        if (at.x > 0 && at.y > 0 && at.x < FRAME_W && at.y < FRAME_H) {
          Object.assign(burst, { x: at.x, y: at.y, power: 1500 });
        }
        // A finger arrives from nowhere; do not sweep from its last tap.
        if (event.pointerType !== 'mouse') {
          Object.assign(pointer, { x: at.x, y: at.y, fromX: at.x, fromY: at.y, windX: 0, windY: 0 });
        }
        wake();
      };
      const onLeave = () => {
        Object.assign(target, { yaw: 0, pitch: 0 });
        Object.assign(pointer, { x: -9999, y: -9999, fromX: -9999, fromY: -9999, windX: 0, windY: 0 });
        wake();
      };

      const sight = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      });
      sight.observe(host);
      const shape = new ResizeObserver(wake);
      shape.observe(host);
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      document.documentElement.addEventListener('mouseleave', onLeave);
      wake();

      cleanUp = () => {
        sight.disconnect();
        shape.disconnect();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onDown);
        document.documentElement.removeEventListener('mouseleave', onLeave);
      };
    };

    const onLost = (event: Event) => {
      event.preventDefault();
      stopped = true;
      cancelAnimationFrame(raf);
      setStill(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    start().catch((error) => {
      if (stopped) return;
      console.warn('Particle portrait fell back to a still image.', error);
      setStill(true);
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', onLost);
      wakeRef.current = () => undefined;
      cleanUp();
    };
  }, [reduced, stage]);

  const flat = still || reduced;

  return (
    <>
      <div
        ref={boxRef}
        role="img"
        aria-label="Illustrated 3D portrait of Tanush Thakran"
        className={`pointer-events-none aspect-[770/712] select-none ${className}`}
      >
        {flat && (
          <img src="/character/center.webp" alt="" width={FRAME_W} height={FRAME_H} className="h-full w-full" />
        )}
      </div>
      {!flat && (
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute -z-10" />
      )}
    </>
  );
};

export default ParticlePortrait;
