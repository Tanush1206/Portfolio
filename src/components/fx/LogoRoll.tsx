import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { inkFor, proof } from '../../data/stack';
import type { Skill } from '../../data/stack';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { build } from './gl';
import { LOGO_FRAGMENT, LOGO_VERTEX, carve, pose } from './logoModel';
import { clamp, ease, smooth, whileSeen } from './whileSeen';

const pad = (value: number) => String(value).padStart(2, '0');
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

/** Scroll between one logo and the next, in screens. */
const STEP = 0.3;
/** Height of one name on the reel behind, in screens. */
const REEL = 0.74;
/** Part of each step spent holding still, at either end. */
const REST = 0.17;

/** Holds near whole numbers and hurries in between. */
const dwell = (value: number) => {
  const whole = Math.floor(value);
  return whole + smooth(clamp((value - whole - REST) / (1 - REST * 2)));
};

/**
 * Every logo as a solid object, one at a time. Scrolling tumbles the one on
 * show up and away while the next rolls in from below, and the page, the
 * giant name and the small print change with it. It is tied to the scroll in
 * both directions, so stopping half way stops it half way.
 *
 * With reduced motion or without WebGL 2 it is a plain sheet of logos.
 */
const LogoRoll = ({ skills, onSkip, children }: { skills: Skill[]; onSkip: () => void; children: ReactNode }) => {
  const bandRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [plain, setPlain] = useState(false);
  const reduced = usePrefersReducedMotion();
  const flat = plain || reduced;
  const skill = skills[index];
  const theme = inkFor(skill.page);

  useEffect(() => {
    window.dispatchEvent(new Event('bandchange'));
    const rail = railRef.current;
    const mark = rail?.children[index] as HTMLElement | undefined;
    if (rail && mark) rail.scrollTo({ left: mark.offsetLeft - rail.clientWidth / 2 + mark.offsetWidth / 2, behavior: 'smooth' });
  }, [index, theme]);

  useEffect(() => {
    const band = bandRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (reduced || !band || !stage || !canvas) return undefined;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
    if (!gl) {
      setPlain(true);
      return undefined;
    }

    const { program, at } = build(gl, LOGO_VERTEX, LOGO_FRAGMENT);
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const slot = gl.getAttribLocation(program, 'a_at');
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    gl.uniform1i(at('u_shape'), 0);
    gl.uniform1i(at('u_colour'), 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // Logos are carved as they come near, the closest first, one at a time.
    const size = window.innerWidth < 768 ? 288 : 448;
    const made = new Map<number, WebGLTexture[]>();
    let busy = false;
    let stopped = false;
    const texture = () => {
      const made_ = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, made_);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return made_ as WebGLTexture;
    };
    const prepare = async (near: number) => {
      if (busy) return;
      const next = skills
        .map((_, other) => other)
        .filter((other) => !made.has(other))
        .sort((one, other) => Math.abs(one - near) - Math.abs(other - near))[0];
      if (next === undefined) return;
      busy = true;
      try {
        if (!skills[next].logo) await document.fonts?.load('800 100px Inter');
        const { shape, colour } = await carve(skills[next], size);
        if (stopped) return;
        gl.activeTexture(gl.TEXTURE0);
        const outline = texture();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, size, size, 0, gl.RED, gl.FLOAT, shape);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        const paint = texture();
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, colour);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        made.set(next, [outline, paint]);
      } catch {
        made.set(next, []);
      } finally {
        busy = false;
      }
    };

    const pages = skills.map(({ page }) => channels(page));
    const pointer = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    let shown = -1;
    let nearest = 0;

    const frame = (dt: number, now: number) => {
      const screen = window.innerHeight;
      const gone = -band.getBoundingClientRect().top / (screen * STEP);
      const goal = clamp(gone, 0, skills.length - 1);
      shown = shown < 0 ? goal : shown + (goal - shown) * ease(dt, 0.09);
      const place = dwell(shown);
      void prepare(Math.round(goal));

      const now_ = Math.round(place);
      if (now_ !== nearest) {
        nearest = now_;
        setIndex(now_);
      }
      const base = Math.min(Math.floor(place), skills.length - 2);
      const share = place - base;
      const page = pages[base].map((from, channel) => from + (pages[base + 1][channel] - from) * share);
      stage.style.backgroundColor = `rgb(${page.map((value) => Math.round(value * 255)).join(' ')})`;
      if (reelRef.current) reelRef.current.style.transform = `translate3d(0, ${-place * REEL * screen}px, 0)`;

      lean.x += (pointer.x - lean.x) * ease(dt, 0.16);
      lean.y += (pointer.y - lean.y) * ease(dt, 0.16);

      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      // One unit is half of a logo. Phones get a smaller one, clear of the text.
      const tall = Math.max(1.75, (1.32 * height) / width);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(at('u_view'), (tall * width) / height, tall);
      gl.uniform1f(at('u_pixel'), (tall * 2) / height);
      gl.uniform3f(at('u_page'), page[0] ** 2.2, page[1] ** 2.2, page[2] ** 2.2);

      [base, base + 1].forEach((which) => {
        const textures = made.get(which);
        const away = which - place;
        if (!textures?.length || Math.abs(away) > 0.98) return;
        const rest = 1 - smooth(clamp(Math.abs(away) * 3));
        const spin = (Math.sin(now / 1300) * 0.42 + lean.x * 0.5) * rest + away * 1.1;
        const tumble = -away * Math.PI * 2 + (lean.y * 0.4 + Math.sin(now / 1900) * 0.07) * rest;
        textures.forEach((item, unit) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, item);
        });
        gl.uniformMatrix3fv(at('u_turn'), false, pose(tumble, spin, away * 0.5));
        const lift = -away * (tall * REEL * 2 - 0.15) + Math.sin(now / 1100) * 0.03 * rest;
        gl.uniform3f(at('u_at'), Math.sin(away * Math.PI) * 0.35, lift, -Math.abs(away) * 0.9);
        gl.uniform1f(at('u_scale'), 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      if (shadowRef.current) {
        const settled = 1 - smooth(clamp(Math.abs(place - now_) * 2.4));
        shadowRef.current.style.opacity = String(settled * 0.34);
        shadowRef.current.style.transform = `translateX(-50%) scaleX(${0.6 + settled * 0.4})`;
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      setPlain(true);
    };
    band.addEventListener('pointermove', onMove);
    canvas.addEventListener('webglcontextlost', onLost);
    const stop = whileSeen(band, frame);
    return () => {
      stopped = true;
      stop();
      band.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      made.forEach((textures) => textures.forEach((item) => gl.deleteTexture(item)));
    };
  }, [reduced, skills]);

  const goTo = (which: number) => {
    const band = bandRef.current;
    if (!band) return;
    const top = band.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + which * STEP * window.innerHeight, behavior: 'smooth' });
  };

  if (flat) {
    return (
      <section data-theme="dark" data-band="" className="section pb-20 pt-32 md:pt-40">
        <div className="mx-auto max-w-shell px-5 sm:px-8 lg:px-12">
          {children}
          <ul className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {skills.map((item) => (
              <li
                key={item.name}
                data-theme={inkFor(item.page)}
                className="flex aspect-square flex-col justify-between rounded-3xl p-5 text-fg"
                style={{ backgroundColor: item.page }}
              >
                {item.logo ? (
                  <img src={`/stack/${item.logo}.svg`} alt="" className="h-1/2 w-auto max-w-full self-start object-contain" />
                ) : (
                  <span aria-hidden="true" className="display text-3xl" style={{ color: item.ink }}>
                    {item.name}
                  </span>
                )}
                <span className="text-sm">{item.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  const evidence = proof(skill);
  return (
    <section
      ref={bandRef}
      data-theme={theme}
      data-band=""
      className="relative"
      style={{ height: `${100 + (skills.length - 1) * STEP * 100}svh` }}
    >
      <div ref={stageRef} className="sticky top-0 h-[100svh] overflow-hidden text-fg" style={{ backgroundColor: skills[0].page }}>
        <div ref={reelRef} aria-hidden="true" className="absolute inset-0 will-change-transform">
          {skills.map(
            ({ name }, which) =>
              Math.abs(which - index) < 3 && (
                <span
                  key={name}
                  className="display absolute inset-x-0 grid h-[100svh] place-items-center whitespace-nowrap !font-semibold opacity-[0.14]"
                  style={{ top: `${which * REEL * 100}svh`, fontSize: `min(${150 / Math.max(name.length, 4)}vw, 32vw, 56svh)` }}
                >
                  {name}
                </span>
              ),
          )}
        </div>

        <div
          ref={shadowRef}
          aria-hidden="true"
          className="absolute left-1/2 top-[70%] h-10 md:top-[79%] w-[min(56vw,46svh)] bg-[radial-gradient(closest-side,#000,transparent)]"
        />
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />

        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-shell items-start justify-between gap-6 px-5 pt-24 sm:px-8 lg:px-12">
          <div>{children}</div>
        </div>

        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-shell px-5 pb-5 sm:px-8 lg:px-12">
          <div className="flex items-end justify-between gap-6">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={skill.name}
                aria-live="off"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.22 }}
              >
                <p className="font-mono-accent text-[0.6875rem] font-medium uppercase tracking-[0.12em]">
                  <span className="tabular">
                    {pad(index + 1)} / {pad(skills.length)}
                  </span>
                  <span className="ml-4 opacity-70">{skill.kind}</span>
                </p>
                <p className="display mt-2 text-[clamp(1.75rem,4vw,3.5rem)] !font-semibold">{skill.name}</p>
                <p className="mt-2 min-h-[2.8em] max-w-md text-sm leading-snug opacity-80 first-letter:uppercase">{evidence ?? ' '}</p>
              </motion.div>
            </AnimatePresence>
            <button type="button" onClick={onSkip} className="btn shrink-0 !px-5 !py-3">
              Skip
            </button>
          </div>

          {/* Every logo in a row: where you are, and a way to jump. */}
          <div
            ref={railRef}
            role="group"
            aria-label="Jump to a skill"
            className="mask-fade-x relative mt-3 flex overflow-x-auto [scrollbar-width:none] xl:justify-center"
          >
            {skills.map((item, which) => (
              <button
                key={item.name}
                type="button"
                aria-label={item.name}
                aria-pressed={which === index}
                onClick={() => goTo(which)}
                className="group grid h-11 w-9 shrink-0 place-items-center"
              >
                <span
                  className={`grid place-items-center rounded-lg bg-white transition-all duration-300 ${
                    which === index ? 'h-8 w-8 opacity-100' : 'h-6 w-6 opacity-50 group-hover:opacity-100'
                  }`}
                >
                  {item.logo ? (
                    <img src={`/stack/${item.logo}.svg`} alt="" className="h-[68%] w-[68%] object-contain" />
                  ) : (
                    <span aria-hidden="true" className="font-mono-accent text-[0.5rem] font-bold text-black">
                      {item.name.replace(/[a-z]/g, '').slice(0, 4)}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default LogoRoll;
