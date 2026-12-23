import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import type { Project } from '../../data/projects';
import CaseStudy from '../CaseStudy';
import ProjectGrid from '../ProjectGrid';
import { ProjectLinks } from '../ProjectLinks';
import ProjectResult from '../ProjectResult';
import { Shell } from '../ui';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { CUBE_FRAGMENT, CUBE_VERTEX, FACES, FLOATS, MOVES, STANDS, apply, brick, forGl, times, turn } from './cubeModel';
import type { Matrix } from './cubeModel';
import { build } from './gl';
import { drawPosters } from './posters';
import { SIDE, clamp, ease, smooth, whileSeen } from './whileSeen';

const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');
/** The first sentence is the pitch; the rest is a press away. */
const pitch = (text: string) => text.split(/(?<=[A-Za-z0-9)])\.\s/)[0].replace(/\.$/, '');

/** Scroll, in screens: before the first turn, for each turn, and to burst. */
const SETTLE = 0.45;
const EACH = 1.15;
const BURST = 1.1;
const AFTER = 0.35;

const BRICKS = Array.from({ length: 27 }, (_, index) => [(index % 3) - 1, (Math.floor(index / 3) % 3) - 1, Math.floor(index / 9) - 1])
  .filter((at) => at.some(Boolean))
  .map((at) => {
    const angle = Math.random() * Math.PI * 2;
    return {
      at,
      way: [Math.cos(angle) * 1.5, Math.random() * 2 - 1, Math.sin(angle)],
      spin: [Math.random() - 0.5, Math.random() - 0.5].map((value) => value * 9),
      late: Math.random() * 0.45,
    };
  });

/**
 * The selected projects on the faces of a puzzle cube. It flies together as
 * the section arrives, its layers twist round to the next project as you
 * scroll, and after the last one it bursts and leaves the way to the rest.
 *
 * The words beside it are ordinary text. The faces are only illustration.
 * With reduced motion, or without WebGL 2, the projects are plain cards.
 */
const ProjectCube = ({ items, total }: { items: Project[]; total: number }) => {
  const bandRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const restRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<Project | null>(null);
  const [plain, setPlain] = useState(false);
  const reduced = usePrefersReducedMotion();
  const turns = Math.min(items.length - 1, MOVES.length);
  const length = SETTLE + turns * EACH + BURST + AFTER;

  useEffect(() => {
    const band = bandRef.current;
    const canvas = canvasRef.current;
    const words = wordsRef.current;
    const rest = restRef.current;
    if (reduced || !band || !canvas || !words || !rest) return undefined;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) {
      setPlain(true);
      return undefined;
    }

    const { program, at } = build(gl, CUBE_VERTEX, CUBE_FRAGMENT);
    const mesh = brick(0.17);
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    ['a_at', 'a_normal'].forEach((name, index_) => {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, FLOATS * 4, index_ * 12);
    });
    gl.useProgram(program);
    gl.uniform3fv(at('u_out'), FACES.flatMap(({ out }) => out));
    gl.uniform3fv(at('u_right'), FACES.flatMap(({ right }) => right));
    gl.uniform3fv(at('u_up'), FACES.flatMap(({ up }) => up));
    gl.enable(gl.DEPTH_TEST);

    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const print = () => {
      const posters = drawPosters(items.map(({ id }) => id));
      const { width } = posters[0];
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, width, width, 6, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      posters.forEach((poster, face) => {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, face, width, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, poster);
      });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameteri(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    };
    print();
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) print();
    });

    const pointer = { x: 0, y: 0 };
    const lean = { x: 0, y: 0 };
    const hand = { on: false, x: 0, y: 0, lastX: 0, lastY: 0 };
    let shown = -9;
    let current = 0;
    // How much of the screen the words take, where they are under the cube.
    let taken = 0;

    const frame = (dt: number, now: number) => {
      const screen = window.innerHeight;
      const goal = clamp(-band.getBoundingClientRect().top / screen, -1, length);
      shown = shown < -8 ? goal : shown + (goal - shown) * ease(dt, 0.09);

      const come = smooth(clamp((shown + 0.75) / 0.95));
      const steps = clamp((shown - SETTLE) / EACH, 0, turns);
      const step = Math.min(Math.floor(steps), turns - 1);
      // Half of each step is spent looking at the project it landed on.
      const share = clamp((steps - step - 0.24) / 0.62);
      const burst = clamp((shown - SETTLE - turns * EACH) / BURST);
      const next = Math.min(step + (share > 0.5 ? 1 : 0), turns);
      if (next !== current) {
        current = next;
        setIndex(next);
      }

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const wide = SIDE.matches;
      const aspect = width / height;

      lean.x += (pointer.x - lean.x) * ease(dt, 0.18);
      lean.y += (pointer.y - lean.y) * ease(dt, 0.18);
      if (!hand.on) {
        hand.x -= hand.x * ease(dt, 0.35);
        hand.y -= hand.y * ease(dt, 0.35);
      }
      const busy = Math.sin(share * Math.PI);
      const view = times(
        turn('x', 0.3 + lean.y * 0.22 + busy * 0.16 + hand.y + Math.sin(now / 2300) * 0.03),
        turn('y', -0.46 + lean.x * 0.32 - busy * 0.22 + hand.x + Math.sin(now / 1900) * 0.05 + (1 - come) * 2.4 + burst * 1.2),
      );

      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // Between two projects there are no words for a moment. Ignore that.
      const covered = words.offsetHeight / canvas.clientHeight;
      if (covered > 0.2) taken = taken === 0 ? covered : taken + (covered - taken) * ease(dt, 0.25);
      const bar = 64 / canvas.clientHeight;
      const room = 1 - bar - taken;
      const size = wide ? Math.min(0.155, aspect * 0.088) : Math.min(0.105, aspect * 0.2, room / 5);
      gl.uniform2f(at('u_view'), aspect, size);
      gl.uniform3f(at('u_centre'), wide ? 0.42 : 0, wide ? 0 : 1 - 2 * (bar + room / 2), 0);

      const { axis, angle } = MOVES[step];
      const layer = axis === 'x' ? 0 : 1;
      const base = STANDS[step];
      BRICKS.forEach(({ at: home, way, spin, late }) => {
        // Layers go one after another, the middle one the long way round.
        const row = Math.round(apply(base, home)[layer]);
        const go = smooth(clamp((share - (1 - row) * 0.14) / 0.72));
        const turned: Matrix = times(times(view, turn(axis, (row === 0 ? angle - Math.sign(angle) * Math.PI * 2 : angle) * go)), base);

        const loose = 1 - smooth(clamp((come - late * 0.6) / (1 - 0.45 * 0.6)));
        const thrown = burst > 0 ? 1 - (1 - burst) ** 2 : 0;
        const far = loose * 16;
        const out = apply(turned, home);
        gl.uniformMatrix3fv(at('u_turn'), false, forGl(turned));
        gl.uniformMatrix3fv(at('u_own'), false, forGl(times(turn('x', spin[0] * (loose + thrown)), turn('y', spin[1] * (loose + thrown)))));
        gl.uniform3fv(at('u_brick'), home);
        gl.uniform3f(
          at('u_off'),
          way[0] * far + (out[0] * 11 - (wide ? 6 : 0)) * thrown,
          way[1] * far + (out[1] * 9 - (wide ? 0 : 3)) * thrown,
          way[2] * far * 0.5 + (out[2] * 6 + 5) * thrown,
        );
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / FLOATS);
      });

      const gone = smooth(clamp(burst * 3));
      words.style.opacity = String(clamp(come * 2 - 1) * (1 - gone));
      words.style.visibility = gone > 0.98 ? 'hidden' : 'visible';
      const arrive = smooth(clamp((burst - 0.35) / 0.5));
      rest.style.opacity = String(arrive);
      rest.style.visibility = arrive < 0.02 ? 'hidden' : 'visible';
      rest.style.transform = `scale(${0.72 + arrive * 0.28})`;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
        pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
      }
      if (!hand.on) return;
      hand.x += (event.clientX - hand.lastX) / 140;
      hand.y = clamp(hand.y + (event.clientY - hand.lastY) / 160, -1.1, 1.1);
      hand.lastX = event.clientX;
      hand.lastY = event.clientY;
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      Object.assign(hand, { on: true, lastX: event.clientX, lastY: event.clientY });
      canvas.setPointerCapture(event.pointerId);
    };
    const onUp = () => {
      hand.on = false;
      // Unwind the short way.
      hand.x = Math.atan2(Math.sin(hand.x), Math.cos(hand.x));
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      setPlain(true);
    };
    band.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('webglcontextlost', onLost);
    const stop = whileSeen(band, frame);
    return () => {
      live = false;
      stop();
      band.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('webglcontextlost', onLost);
    };
  }, [reduced, items, turns, length]);

  const dialog = <CaseStudy project={open} onClose={() => setOpen(null)} />;

  if (reduced || plain) {
    return (
      <section data-theme="light" data-band="" aria-label="Selected projects" className="section pb-24 md:pb-32">
        <Shell>
          <ProjectGrid items={items} onOpen={setOpen} />
          <Link to="/projects" className="btn-ghost mt-12">
            View all work
          </Link>
        </Shell>
        {dialog}
      </section>
    );
  }

  const project = items[index];
  return (
    <section
      ref={bandRef}
      data-theme="light"
      data-band=""
      aria-label="Selected projects"
      className="section"
      style={{ height: `${100 + length * 100}svh` }}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-mouse-content="Drag to turn"
          className="absolute inset-0 h-full w-full cursor-grab touch-pan-y [mask-image:linear-gradient(transparent,#000_20%)] active:cursor-grabbing"
        />

        <div
          ref={wordsRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-shell flex-col justify-end px-5 pb-8 sm:px-8 lg:px-12 side:top-0 side:justify-center side:pb-0 low:pt-16"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={project.id}
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -26 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-[34rem] side:w-[42%]"
            >
              <p className="kicker flex gap-4">
                <span className="tabular">
                  {pad(index + 1)} / {pad(items.length)}
                </span>
                <span>{readable(project.status)}</span>
              </p>
              <h3 className="display mt-4 text-[clamp(1.9rem,min(4.4vw,8svh),4rem)] lg:mt-7">{readable(project.title)}</h3>
              <ProjectResult project={project} className="mt-4 lg:mt-7 low:mt-3" />
              <p className="mt-4 line-clamp-3 text-[0.9375rem] leading-relaxed text-muted sm:text-base lg:mt-6 lg:line-clamp-5 lg:text-[1.0625rem] low:hidden">
                {pitch(project.description)}.
              </p>
              <div className="pointer-events-auto mt-6 flex w-fit flex-wrap gap-3 lg:mt-9 low:mt-4">
                <button type="button" onClick={() => setOpen(project)} className="btn">
                  Read the full story
                </button>
                <ProjectLinks project={project} quiet />
              </div>
            </motion.article>
          </AnimatePresence>
        </div>

        <div ref={restRef} className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center opacity-0">
          <div>
            <p className="kicker">{pad(total - items.length)} more on the road</p>
            <Link
              to="/projects"
              data-mouse-content="See everything"
              className="display pointer-events-auto mt-5 block text-[clamp(3rem,11vw,10rem)] !font-semibold"
            >
              View all work →
            </Link>
          </div>
        </div>
      </div>
      {dialog}
    </section>
  );
};

export default ProjectCube;
