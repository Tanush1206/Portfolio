import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { build, loadImage } from './gl';
import { SIDE, clamp, ease, whileSeen } from './whileSeen';

const DROPS = 26;
/** Seconds a drop of colour lasts. */
const LIFE = 1.7;

const VERTEX = `#version 300 es
in vec2 a_at;
void main() { gl_Position = vec4(a_at, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_lines;
uniform sampler2D u_colour;
uniform vec2 u_size;      // the panel, in page pixels
uniform vec4 u_frame;     // where he sits in it: x, y, width, height
uniform vec3 u_drops[${DROPS}];
uniform float u_ratio;
uniform float u_time;
out vec4 o;

float rule(vec2 p, float every, float thick) {
  vec2 away = abs(fract(p / every + .5) - .5) * every;
  return 1. - smoothstep(thick * .5, thick * .5 + .8, min(away.x, away.y));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_size.y * u_ratio - gl_FragCoord.y) / u_ratio;
  vec2 uv = (p - u_frame.xy) / u_frame.zw;
  bool inside = all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.)));

  // The drawing: squared paper, faint creases, white ink.
  vec2 middle = p - u_size * .5;
  float shade = 1. - dot(middle, middle) / dot(u_size, u_size) * .9;
  vec3 plan = vec3(.075, .075, .084) * shade;
  plan += rule(p - u_frame.xy, 28., 1.) * .035 + rule(p - u_frame.xy, 140., 1.) * .07;
  float ink = inside ? texture(u_lines, uv).r : 0.;
  // Centre line and eye line, dashed, the way a draughtsman sets out a face.
  vec2 axis = u_frame.xy + u_frame.zw * vec2(.5, .368);
  float dash = step(.32, fract((p.x + p.y) / 22.));
  float guide = max(1. - smoothstep(.4, 1.2, abs(p.x - axis.x)), 1. - smoothstep(.4, 1.2, abs(p.y - axis.y)));
  plan = mix(plan, vec3(.965), max(ink * .96, guide * dash * .3));

  // The finished picture, lit from behind.
  float glow = exp(-dot(p - axis, p - axis) / (u_frame.z * u_frame.z * .22));
  vec3 done = mix(vec3(.067, .067, .078), vec3(.3, .35, .37), glow * .75);
  vec4 him = inside ? texture(u_colour, uv) : vec4(0.);
  done = done * (1. - him.a) + him.rgb;

  // Drops of pointer that run together like water.
  vec2 wave = vec2(sin(p.y * .021 + u_time * 1.3), cos(p.x * .024 - u_time * 1.1)) * 9.
            + vec2(sin(p.y * .06 - u_time * 2.), cos(p.x * .055 + u_time * 1.7)) * 3.;
  float wet = 0.;
  for (int i = 0; i < ${DROPS}; i++) {
    vec2 away = p + wave - u_drops[i].xy;
    wet += u_drops[i].z * u_drops[i].z / (dot(away, away) + 1.);
  }
  float open = smoothstep(.97, 1.05, wet);
  float edge = smoothstep(.86, .97, wet) * (1. - open);
  vec3 c = mix(plan, done, open);
  o = vec4(mix(c, vec3(.965), edge * .9), 1.);
}`;

/**
 * He starts as a blueprint of himself, and the pointer turns the drawing into
 * the finished thing wherever it goes. Left alone, or on a touch screen, a
 * slow wandering spot does it instead, so the trick is never missed.
 */
const Blueprint = ({ children }: { children: ReactNode }) => {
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

    let stopped = false;
    let cleanUp = () => undefined as void;
    const start = async () => {
      const [lines, colour] = await Promise.all([
        loadImage('/character/lines.webp'),
        loadImage('/character/center.webp'),
      ]);
      if (stopped) return;
      const { program, at } = build(gl, VERTEX, FRAGMENT);
      gl.bindVertexArray(gl.createVertexArray());
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const slot = gl.getAttribLocation(program, 'a_at');
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(program);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      [lines, colour].forEach((image, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      });
      gl.uniform1i(at('u_lines'), 0);
      gl.uniform1i(at('u_colour'), 1);

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const drops = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, born: -99 }));
      const packed = new Float32Array(DROPS * 3);
      const pointer = { x: 0, y: 0, touched: -99 };
      const brush = { x: 0, y: 0 };
      let next = 0;
      let clock = 0;
      let placed = false;

      const frame = (dt: number) => {
        clock += dt;
        const width = band.clientWidth;
        const height = band.clientHeight;
        if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
          canvas.width = Math.round(width * ratio);
          canvas.height = Math.round(height * ratio);
        }
        // To the right of the title where there is room, centred where not.
        const wide = SIDE.matches;
        const tall = Math.min(height * (wide ? 0.86 : 0.62), (width * (wide ? 0.6 : 1.12)) / 1.0815);
        const across = tall * 1.0815;
        const left = wide ? width * 0.62 - across / 2 : (width - across) / 2;
        const top = height - tall;

        const idle = clock - pointer.touched > 2.2;
        const goal = idle
          ? {
              x: left + across * (0.5 + 0.2 * Math.sin(clock * 0.9)),
              y: top + tall * (0.42 + 0.22 * Math.sin(clock * 1.37 + 0.6)),
            }
          : pointer;
        // Start on him rather than sweeping in from the corner.
        if (!placed) Object.assign(brush, { x: goal.x, y: goal.y });
        placed = true;
        brush.x += (goal.x - brush.x) * ease(dt, idle ? 0.35 : 0.07);
        brush.y += (goal.y - brush.y) * ease(dt, idle ? 0.35 : 0.07);
        const last = drops[(next + DROPS - 1) % DROPS];
        if (clock - last.born > LIFE / (DROPS - 2)) {
          drops[next] = { x: brush.x, y: brush.y, born: clock };
          next = (next + 1) % DROPS;
        }
        const reach = clamp(across * 0.115, 38, 88);
        drops.forEach((drop, index) => {
          const age = (clock - drop.born) / LIFE;
          const swell = age < 0 || age > 1 ? 0 : Math.min(age * 9, 1) * (1 - age) ** 0.8;
          packed.set([drop.x, drop.y, reach * swell * 0.62], index * 3);
        });

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(at('u_size'), width, height);
        gl.uniform4f(at('u_frame'), left, top, across, tall);
        gl.uniform3fv(at('u_drops'), packed);
        gl.uniform1f(at('u_ratio'), ratio);
        gl.uniform1f(at('u_time'), clock);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const onMove = (event: PointerEvent) => {
        const rect = band.getBoundingClientRect();
        pointer.x = event.clientX - rect.left;
        pointer.y = event.clientY - rect.top;
        pointer.touched = clock;
      };
      band.addEventListener('pointermove', onMove);
      const stop = whileSeen(band, frame);
      cleanUp = () => {
        stop();
        band.removeEventListener('pointermove', onMove);
      };
    };
    start().catch(() => {
      if (!stopped) setPlain(true);
    });
    return () => {
      stopped = true;
      cleanUp();
    };
  }, [reduced]);

  const flat = plain || reduced;
  return (
    <section
      ref={bandRef}
      data-theme="dark"
      data-band=""
      className="relative h-[100svh] min-h-[34rem] overflow-hidden low:min-h-[20rem] bg-[#131315] text-fg"
    >
      {flat ? (
        <img
          src="/character/center.webp"
          alt=""
          width={770}
          height={712}
          className="absolute bottom-0 left-1/2 h-[62%] w-auto max-w-none -translate-x-1/2 side:left-[62%] side:h-[86%]"
        />
      ) : (
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      )}
      {children}
    </section>
  );
};

export default Blueprint;
