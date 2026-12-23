import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { DOODLES } from './doodles';
import { clamp, whileSeen } from './whileSeen';

const STICKS = [
  { name: 'White', colour: '#f4f1e8' },
  { name: 'Yellow', colour: '#ffd76b' },
  { name: 'Pink', colour: '#ff9fb2' },
];

let speckle: HTMLCanvasElement | null = null;
/** The tooth of the board: the pits that chalk skips over. */
const grain = () => {
  if (speckle) return speckle;
  speckle = document.createElement('canvas');
  speckle.width = 220;
  speckle.height = 220;
  const pen = speckle.getContext('2d');
  if (!pen) return speckle;
  const image = pen.createImageData(220, 220);
  for (let n = 0; n < image.data.length; n += 4) {
    const v = Math.random();
    image.data[n + 3] = v < 0.3 ? 215 * Math.random() : v < 0.62 ? 70 * Math.random() : 0;
  }
  pen.putImageData(image, 0, 0);
  return speckle;
};

/** One chalk drawing, which draws itself when reached and then keeps going. */
export const Doodle = ({ name, late = 0 }: { name: string; late?: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const pen = canvas?.getContext('2d');
    const draw = DOODLES[name];
    if (!canvas || !pen || !draw) return undefined;
    const pits = pen.createPattern(grain(), 'repeat');
    let clock = -late;
    const paint = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const size = canvas.clientWidth;
      if (size === 0) return;
      if (canvas.width !== Math.round(size * ratio)) {
        canvas.width = Math.round(size * ratio);
        canvas.height = canvas.width;
      }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, size, size);
      pen.lineCap = 'round';
      pen.lineJoin = 'round';
      // A little air round it, so nothing is cut at the edge.
      const inset = size * 0.04;
      pen.translate(inset, inset);
      draw(pen, size - inset * 2, clamp(clock / 1.7), Math.max(clock - 1.7, 0));
      if (!pits) return;
      pen.globalCompositeOperation = 'destination-out';
      pen.fillStyle = pits;
      pen.fillRect(-inset, -inset, size, size);
      pen.globalCompositeOperation = 'source-over';
    };
    if (reduced) {
      clock = 6.4;
      paint();
      const shape = new ResizeObserver(paint);
      shape.observe(canvas);
      return () => shape.disconnect();
    }
    return whileSeen(canvas, (dt) => {
      // Not until a good part of it is on screen, or the drawing is missed.
      const { top, height } = canvas.getBoundingClientRect();
      if (clock > -late || top + height * 0.45 < window.innerHeight) clock += dt;
      if (clock > 0) paint();
    });
  }, [name, late, reduced]);

  return <canvas ref={canvasRef} aria-hidden="true" className="aspect-square w-full" />;
};

/** Handwriting, written on from left to right. */
export const Written = ({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) => (
  // Watched from outside: something clipped to nothing is never seen.
  <motion.span
    className={`font-chalk block ${className}`}
    initial="blank"
    whileInView="written"
    viewport={{ once: true, amount: 0.4 }}
  >
    <motion.span
      className="block [filter:url(#chalk)]"
      variants={{ blank: { clipPath: 'inset(-20% 100% -20% 0)' }, written: { clipPath: 'inset(-20% -2% -20% 0)' } }}
      transition={{ duration: 1, delay, ease: [0.45, 0.1, 0.4, 1] }}
    >
      {children}
    </motion.span>
  </motion.span>
);

/**
 * A blackboard. Whatever is put on it is written in chalk, and a mouse can
 * write on it too: pick a stick from the tray, drag, and wipe it when done.
 */
const Chalkboard = ({ children }: { children: ReactNode }) => {
  const boardRef = useRef<HTMLElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  const slateRef = useRef<HTMLCanvasElement>(null);
  const dusterRef = useRef<HTMLSpanElement>(null);
  const stick = useRef(STICKS[0].colour);
  const [held, setHeld] = useState(0);
  const [marked, setMarked] = useState(false);

  useEffect(() => {
    const board = boardRef.current;
    const dust = dustRef.current;
    const slate = slateRef.current;
    if (!board || !dust || !slate) return undefined;
    const pen = slate.getContext('2d');
    const old = dust.getContext('2d');
    if (!pen || !old) return undefined;

    const fit = () => {
      const [width, height] = [board.clientWidth, board.clientHeight];
      if (slate.width === width && Math.abs(slate.height - height) < 2) return;
      [slate, dust].forEach((canvas) => {
        canvas.width = width;
        canvas.height = height;
      });
      setMarked(false);
      // Years of wiping: broad, faint, overlapping swipes.
      for (let n = 0; n < 60; n += 1) {
        const [x, y] = [Math.random() * width, Math.random() * height];
        const long = 220 + Math.random() * 520;
        old.save();
        old.translate(x, y);
        old.rotate((Math.random() - 0.5) * 0.9);
        const smear = old.createLinearGradient(-long / 2, 0, long / 2, 0);
        smear.addColorStop(0, 'rgba(244,241,232,0)');
        smear.addColorStop(0.5, `rgba(244,241,232,${0.012 + Math.random() * 0.026})`);
        smear.addColorStop(1, 'rgba(244,241,232,0)');
        old.fillStyle = smear;
        old.fillRect(-long / 2, -30, long, 34 + Math.random() * 60);
        old.restore();
      }
    };
    const shape = new ResizeObserver(fit);
    shape.observe(board);
    fit();

    let last: { x: number; y: number } | null = null;
    const spot = (event: PointerEvent) => {
      const box = board.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onDown = (event: PointerEvent) => {
      // A finger is for scrolling.
      if (event.pointerType === 'touch' || event.button !== 0 || (event.target as Element).closest('a, button')) return;
      last = spot(event);
    };
    const onMove = (event: PointerEvent) => {
      if (!last) return;
      const now = spot(event);
      const far = Math.hypot(now.x - last.x, now.y - last.y);
      if (far < 1) return;
      pen.fillStyle = stick.current;
      for (let step = 0; step < far; step += 1.1) {
        const k = step / far;
        const [x, y] = [last.x + (now.x - last.x) * k, last.y + (now.y - last.y) * k];
        for (let n = 0; n < 9; n += 1) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * 3.4;
          pen.globalAlpha = 0.25 + Math.random() * 0.6;
          pen.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2, 1.2);
        }
        if (Math.random() < 0.05) {
          pen.globalAlpha = 0.3;
          pen.fillRect(x + (Math.random() - 0.5) * 14, y + Math.random() * 16, 1, 1);
        }
      }
      pen.globalAlpha = 1;
      last = now;
      setMarked(true);
    };
    const onUp = () => (last = null);
    board.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      shape.disconnect();
      board.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  /** The duster crosses the part on screen in broad strokes, and takes it off. */
  const wipe = () => {
    const slate = slateRef.current;
    const duster = dusterRef.current;
    const pen = slate?.getContext('2d');
    if (!slate || !duster || !pen) return;
    setMarked(false);
    const box = slate.getBoundingClientRect();
    const top = Math.max(-box.top, 0);
    const high = Math.min(window.innerHeight, box.bottom) - Math.max(box.top, 0);
    const began = performance.now();
    const passes = Math.max(Math.ceil(high / 150), 2);
    duster.style.opacity = '1';
    let before = { x: -80, y: top };
    const step = (now: number) => {
      const k = Math.min(Math.max(now - began, 0) / 1100, 1);
      const pass = k * passes;
      const row = Math.min(Math.floor(pass), passes - 1);
      const u = pass - row;
      const x = (row % 2 === 0 ? u : 1 - u) * slate.width;
      const y = top + ((row + u) / passes) * high;
      pen.save();
      pen.globalCompositeOperation = 'destination-out';
      pen.lineWidth = 210;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.moveTo(before.x, before.y);
      pen.lineTo(x, y);
      pen.stroke();
      pen.restore();
      before = { x, y };
      duster.style.transform = `translate3d(${x - 60}px, ${y - 38}px, 0) rotate(${row % 2 === 0 ? 8 : -8}deg)`;
      if (k < 1) {
        requestAnimationFrame(step);
        return;
      }
      pen.clearRect(0, 0, slate.width, slate.height);
      duster.style.opacity = '0';
    };
    requestAnimationFrame(step);
  };

  return (
    <section ref={boardRef} data-theme="dark" data-band="" className="section select-none overflow-hidden !bg-[#1f2423]">
      <svg aria-hidden="true" className="absolute h-0 w-0">
        <filter id="chalk" x="-2%" y="-10%" width="104%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.55" />
          <feComposite in="SourceGraphic" operator="in" />
        </filter>
      </svg>
      <canvas ref={dustRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      <canvas ref={slateRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
      <div className="relative">{children}</div>

      <span ref={dusterRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-20 h-[76px] w-[120px] rounded-lg bg-gradient-to-b from-[#c8925c] to-[#8a5a30] opacity-0 shadow-[0_18px_0_-2px_#e9e3d4]" />

      {/* The tray along the bottom. */}
      <div className="relative z-20 hidden border-t-[10px] border-[#8a5a30] bg-[#5f3d20] shadow-[0_-3px_0_#b98350] [@media(hover:hover)_and_(pointer:fine)]:block">
        <div className="mx-auto flex max-w-shell items-center gap-3 px-5 py-3 sm:px-8 lg:px-12">
          {STICKS.map(({ name, colour }, index) => (
            <button
              key={name}
              type="button"
              aria-label={`${name} chalk`}
              aria-pressed={held === index}
              onClick={() => {
                stick.current = colour;
                setHeld(index);
              }}
              style={{ backgroundColor: colour }}
              className={`h-4 w-20 rounded-[5px] shadow-[inset_0_-4px_0_rgba(0,0,0,0.16)] transition-transform duration-300 ${held === index ? '-translate-y-2 rotate-[-4deg]' : ''}`}
            />
          ))}
          <p className="font-chalk ml-4 text-lg text-[#f4e6cf]">Take a stick and draw on the board</p>
          <button
            type="button"
            onClick={wipe}
            disabled={!marked}
            className="font-chalk ml-auto rounded-lg bg-[#c8925c] px-5 py-1.5 text-lg text-[#2b1a0c] shadow-[0_5px_0_#e9e3d4] transition duration-300 disabled:opacity-40"
          >
            Wipe it
          </button>
        </div>
      </div>
    </section>
  );
};

export default Chalkboard;
