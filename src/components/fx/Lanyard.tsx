import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { SIDE, clamp, whileSeen } from './whileSeen';

interface Bead {
  x: number;
  y: number;
  /** Where it was one step ago. Speed is the difference. */
  px: number;
  py: number;
  /** How readily it gives way to what it is tied to. */
  give: number;
}

const LINKS = 9;
const STEP = 1 / 120;
const FALL = 2700;

const bead = (x: number, y: number, give: number): Bead => ({ x, y, px: x, py: y, give });

const tie = (a: Bead, b: Bead, long: number, slack: boolean) => {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const far = Math.hypot(dx, dy) || 0.001;
  // Cloth pulls but does not push.
  if (slack && far < long) return;
  const off = (far - long) / far / (a.give + b.give || 1);
  a.x += dx * off * a.give;
  a.y += dy * off * a.give;
  b.x -= dx * off * b.give;
  b.y -= dy * off * b.give;
};

/**
 * A badge on a printed strap, hung over a rail at the top of the band. It can
 * be pulled about, thrown and spun, and a click turns it over. `children` is
 * whatever stands beside it.
 */
const Lanyard = ({ print, front, back, children }: { print: string; front: ReactNode; back: ReactNode; children: ReactNode }) => {
  const bandRef = useRef<HTMLDivElement>(null);
  const hookRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const flip = useRef<() => void>(() => undefined);
  const [over, setOver] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const [band, hook, canvas] = [bandRef.current, hookRef.current, canvasRef.current];
    const [badge, card, shade] = [badgeRef.current, cardRef.current, shadeRef.current];
    const pen = canvas?.getContext('2d');
    if (!band || !hook || !canvas || !badge || !card || !shade || !pen) return undefined;

    let middle = 0;
    let [strap, tall, across, apart] = [0, 0, 0, 0];
    let [left, right]: [Bead[], Bead[]] = [[], []];
    let clip = bead(0, 0, 0.6);
    let foot = bead(0, 0, 0.16);
    let turn = 0;
    let rate = 0;
    let goal = 0;
    let hung = reduced;
    let loose = false;
    let held: { x: number; y: number; u: number; off: number; moved: number } | null = null;

    const step = () => {
      const beads = [...left.slice(1, -1), ...right.slice(1, -1), clip, foot];
      beads.forEach((b) => {
        const [vx, vy] = [(b.x - b.px) * 0.991, (b.y - b.py) * 0.994];
        [b.px, b.py] = [b.x, b.y];
        b.x += vx;
        b.y += vy + FALL * STEP * STEP;
      });
      const link = strap / LINKS;
      for (let n = 0; n < 16; n += 1) {
        [left, right].forEach((chain) => {
          for (let k = 0; k < LINKS; k += 1) tie(chain[k], chain[k + 1], link, true);
        });
        tie(clip, foot, tall, false);
        if (!held) continue;
        // The hand can only take it as far as the strap allows, and a bit.
        const reach = strap + tall * held.u;
        const [hx, hy] = [held.x - middle, held.y];
        const far = Math.hypot(hx, hy) || 1;
        const cap = far > reach ? (reach + 46 * (1 - Math.exp(-(far - reach) / 160))) / far : 1;
        const angle = Math.atan2(foot.x - clip.x, foot.y - clip.y);
        const tx = middle + hx * cap - Math.cos(angle) * held.off;
        const ty = hy * cap + Math.sin(angle) * held.off;
        const u = held.u;
        const share = (1 - u) ** 2 + u ** 2;
        const [ex, ey] = [tx - (clip.x + (foot.x - clip.x) * u), ty - (clip.y + (foot.y - clip.y) * u)];
        clip.x += (ex * (1 - u) * 0.5) / share;
        clip.y += (ey * (1 - u) * 0.5) / share;
        foot.x += (ex * u * 0.5) / share;
        foot.y += (ey * u * 0.5) / share;
      }
    };

    const hang = () => {
      const wide = SIDE.matches;
      const box = hook.getBoundingClientRect();
      const frame = band.getBoundingClientRect();
      across = badge.offsetWidth;
      tall = badge.offsetHeight + 30;
      middle = box.left + box.width / 2 - frame.left;
      const top = box.top - frame.top;
      // On a phone it hangs from its own rail, under the words.
      canvas.style.top = `${wide ? 0 : top}px`;
      badge.parentElement!.style.top = canvas.style.top;
      strap = (wide ? hook.offsetHeight : hook.clientHeight) - tall - (wide ? 70 : 50);
      apart = across * 0.2;
      clip = reduced ? bead(middle, strap, 0.6) : bead(middle + 260, -tall - 160, 0.6);
      foot = reduced ? bead(middle, strap + tall, 0.16) : bead(middle + 420, -190, 0.16);
      const chain = (x: number) =>
        Array.from({ length: LINKS + 1 }, (_, k) => {
          if (k === LINKS) return clip;
          const share = k / LINKS;
          return bead(x + (clip.x - x) * share, clip.y * share, k === 0 ? 0 : 1);
        });
      left = chain(middle - apart);
      right = chain(middle + apart);
    };

    /** The strap as a band of cloth: edges, stitching, and its lettering. */
    const cloth = (chain: Bead[], face: string, ink: string, shadow: boolean) => {
      const path = new Path2D();
      const wide = across * 0.105;
      const offX = shadow ? 30 : 0;
      const offY = shadow ? 34 : 0;
      path.moveTo(chain[0].x + offX, chain[0].y - 6 + offY);
      for (let k = 1; k < LINKS; k += 1) {
        const [a, b] = [chain[k], chain[k + 1]];
        path.quadraticCurveTo(a.x + offX, a.y + offY, (a.x + b.x) / 2 + offX, (a.y + b.y) / 2 + offY);
      }
      path.lineTo(clip.x + offX, clip.y + offY);
      pen.lineJoin = 'round';
      pen.lineCap = 'butt';
      if (shadow) {
        for (const [extra, alpha] of [[14, 0.1], [6, 0.12], [0, 0.16]]) {
          pen.strokeStyle = `rgba(0,0,0,${alpha})`;
          pen.lineWidth = wide + extra;
          pen.stroke(path);
        }
        return;
      }
      pen.strokeStyle = face;
      pen.lineWidth = wide;
      pen.stroke(path);
      // Lettering, walked along the cloth.
      pen.fillStyle = ink;
      pen.font = `600 ${wide * 0.42}px "Geist Mono", monospace`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      const pitch = wide * 0.4;
      let next = pitch;
      let gone = 0;
      let letter = 0;
      for (let k = 0; k < LINKS; k += 1) {
        const [a, b] = [chain[k], chain[k + 1]];
        const far = Math.hypot(b.x - a.x, b.y - a.y);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        while (next < gone + far && next < strap - 26) {
          const share = (next - gone) / far;
          pen.save();
          pen.translate(a.x + (b.x - a.x) * share, a.y + (b.y - a.y) * share);
          pen.rotate(angle);
          pen.fillText(print[letter % print.length], 0, 0.5);
          pen.restore();
          letter += 1;
          next += pitch;
        }
        gone += far;
      }
    };

    const draw = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const [width, height] = [canvas.clientWidth, canvas.clientHeight];
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, width, height);
      const angle = Math.atan2(foot.x - clip.x, foot.y - clip.y);

      cloth(left, '', '', true);
      cloth(right, '', '', true);
      cloth(right, '#bfbfc6', '#55555c', false);
      cloth(left, '#f6f6f6', '#111114', false);
      // The rail it hangs over, and the two folds going round it.
      const steel = pen.createLinearGradient(0, 0, 0, 12);
      steel.addColorStop(0, '#6f6f78');
      steel.addColorStop(0.35, '#d9d9e0');
      steel.addColorStop(1, '#3a3a40');
      pen.fillStyle = steel;
      const long = Math.min(across * 1.5, width * 0.9);
      pen.beginPath();
      pen.roundRect(middle - long / 2, 0, long, 11, 5.5);
      pen.fill();
      const wide = across * 0.105;
      [left[0], right[0]].forEach(({ x }, side) => {
        pen.fillStyle = side === 0 ? '#ffffff' : '#d2d2d8';
        pen.beginPath();
        pen.roundRect(x - wide / 2, -8, wide, 24, 6);
        pen.fill();
      });

      // Crimp, swivel and hook, turned with the badge.
      pen.save();
      pen.translate(clip.x, clip.y);
      pen.rotate(-angle);
      const metal = pen.createLinearGradient(-wide * 0.6, 0, wide * 0.6, 0);
      metal.addColorStop(0, '#55555d');
      metal.addColorStop(0.4, '#f2f2f6');
      metal.addColorStop(1, '#6a6a73');
      pen.fillStyle = metal;
      pen.beginPath();
      pen.roundRect(-wide * 0.62, -16, wide * 1.24, 20, 3);
      pen.fill();
      pen.fillRect(-4, 4, 8, 8);
      pen.strokeStyle = metal;
      pen.lineWidth = 4.5;
      pen.lineCap = 'round';
      const lean = Math.max(Math.abs(Math.cos(turn)), 0.35);
      pen.beginPath();
      pen.ellipse(0, 31, 9 * lean + 2, 20, 0, 0, Math.PI * 2);
      pen.stroke();
      pen.restore();

      const place = `translate3d(${clip.x - across / 2}px, ${clip.y}px, 0) rotate(${-angle}rad) translateY(30px)`;
      badge.style.transform = place;
      card.style.transform = `perspective(1300px) rotateY(${turn}rad)`;
      shade.style.transform = `translate3d(30px, 34px, 0) ${place} scaleX(${0.12 + 0.88 * Math.abs(Math.cos(turn))})`;
      card.style.setProperty('--shine', `${22 + Math.sin(turn + angle * 1.6) * 90 + angle * 60}%`);
      badge.parentElement!.style.visibility = 'visible';
    };

    const settle = (dt: number) => {
      // Thrown hard enough to spin, it may stop on either face.
      if (Math.abs(rate) < 8 && !held) loose = false;
      if (loose) goal = Math.round((turn + rate * 0.12) / Math.PI) * Math.PI;
      rate += ((goal - turn) * 46 - rate * 3.4) * dt;
      turn += rate * dt;
      setOver(Math.round(goal / Math.PI) % 2 !== 0);
    };

    let owed = 0;
    let lastY = window.scrollY;
    const stop = reduced
      ? () => undefined
      : whileSeen(band, (dt) => {
          if (!hung) {
            if (canvas.getBoundingClientRect().top > window.innerHeight * 0.4) return;
            hung = true;
          }
          // The page moving under it sets it swinging a little.
          const scrolled = clamp((window.scrollY - lastY) / 90, -1, 1);
          lastY = window.scrollY;
          foot.px -= scrolled * 0.5;
          for (owed = Math.min(owed + dt, 0.05); owed >= STEP; owed -= STEP) step();
          settle(dt);
          draw();
        });

    let first = true;
    let was = 0;
    const shape = new ResizeObserver(() => {
      if (!first && band.clientWidth === was) return;
      was = band.clientWidth;
      hang();
      if (reduced || (hung && !first)) {
        for (let n = 0; n < 900; n += 1) step();
        draw();
      }
      first = false;
    });
    shape.observe(band);
    // Again once the lettering has its font, if it has been hung by then.
    if (reduced) document.fonts.ready.then(() => left.length > 0 && draw());

    flip.current = () => {
      goal = (Math.round(goal / Math.PI) + 1) * Math.PI;
      if (!reduced) return;
      turn = goal;
      setOver(Math.round(goal / Math.PI) % 2 !== 0);
      draw();
    };

    const spot = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || reduced) return;
      const at = spot(event);
      const angle = Math.atan2(foot.x - clip.x, foot.y - clip.y);
      const [dx, dy] = [at.x - clip.x, at.y - clip.y];
      held = {
        ...at,
        u: clamp((dx * Math.sin(angle) + dy * Math.cos(angle)) / tall),
        off: dx * Math.cos(angle) - dy * Math.sin(angle),
        moved: 0,
      };
      loose = true;
    };
    const onMove = (event: PointerEvent) => {
      const at = spot(event);
      if (held) {
        held.moved += Math.abs(at.x - held.x) + Math.abs(at.y - held.y);
        rate += (at.x - held.x) * 0.035;
        held.x = at.x;
        held.y = at.y;
      } else if (event.pointerType === 'mouse' && hung && !reduced && badge.contains(event.target as Node)) {
        // Brushed against in passing.
        foot.px -= clamp(event.movementX, -30, 30) * 0.035;
        rate += clamp(event.movementX, -30, 30) * 0.012;
      }
    };
    let dragged = false;
    const onUp = () => {
      dragged = held !== null && held.moved > 6;
      held = null;
    };
    const onClick = () => {
      if (!dragged) flip.current();
      dragged = false;
    };
    badge.addEventListener('pointerdown', onDown);
    badge.addEventListener('click', onClick);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      stop();
      shape.disconnect();
      badge.removeEventListener('pointerdown', onDown);
      badge.removeEventListener('click', onClick);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [reduced, print]);

  return (
    <div ref={bandRef} className="relative overflow-hidden bg-[radial-gradient(46rem_38rem_at_50%_78%,#34343a,transparent)] lg:bg-[radial-gradient(52rem_40rem_at_73%_42%,#3a3a41,transparent)]">
      <div className="relative mx-auto grid w-full max-w-shell grid-cols-1 px-5 sm:px-8 lg:px-12 side:grid-cols-12 side:gap-8">
        <div className="pt-24 side:col-span-7 side:self-center side:py-24 low:py-16">{children}</div>
        <div ref={hookRef} className="mt-16 h-[37.5rem] side:col-span-5 side:mt-0 lg:h-[51.25rem] low:h-[31rem]" />
      </div>

      <div className="pointer-events-none invisible absolute inset-x-0 bottom-0 top-0">
        <div ref={shadeRef} aria-hidden="true" className="absolute left-0 top-0 h-[22rem] w-[15.5rem] origin-[50%_0] rounded-3xl bg-black/60 blur-2xl lg:h-[28.25rem] lg:w-[20rem]" />
        <button
          ref={badgeRef}
          type="button"
          aria-pressed={over}
          aria-label="Turn the badge over"
          data-mouse-content="Drag, throw or click"
          className="pointer-events-auto absolute left-0 top-0 block h-[22rem] w-[15.5rem] origin-[50%_0] cursor-grab touch-pan-y select-none text-left active:cursor-grabbing lg:h-[28.25rem] lg:w-[20rem]"
        >
          <span ref={cardRef} className="relative block h-full w-full [transform-style:preserve-3d]">
            <span data-theme="light" className="badge-face">{front}</span>
            <span data-theme="dark" className="badge-face [transform:rotateY(180deg)]">{back}</span>
          </span>
        </button>
      </div>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-full w-full" />
    </div>
  );
};

export default Lanyard;
