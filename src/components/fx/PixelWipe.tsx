import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { Location } from 'react-router-dom';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp } from './whileSeen';

export interface Goodbye {
  hold: number;
  cancel?: () => void;
}

const NAMES: Record<string, string> = {
  '/': 'Tanush',
  '/home': 'Home',
  '/projects': 'Work',
  '/skills': 'Skills',
  '/certificates': 'Certificates',
  '/about': 'About',
  '/experience': 'Experience',
  '/contact': 'Contact',
};

/** Seconds to cover the old page, sit on the name, and clear the new one. */
const COVER = 0.36;
const SIT = 0.16;
const CLEAR = 0.42;

/**
 * Changes page behind a wipe of pixels. Squares switch on across the screen,
 * each lit for a moment as it lands, the route changes while nothing of it
 * can be seen, and they switch off again in the same order.
 *
 * `children` is given the location to draw, which trails the real one by the
 * time the cover takes. A hash on the same page changes at once.
 *
 * A `leaving` event is sent first. A page with a goodbye of its own can put
 * the seconds it needs in `detail.hold`, and the squares wait for it. Going
 * back before it is covered calls `detail.cancel`.
 */
const PixelWipe = ({ children }: { children: (location: Location) => ReactNode }) => {
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(location);
  const drawn = useRef(location);
  const running = useRef(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    wanted.current = location;
    const show = () => {
      drawn.current = wanted.current;
      setShown(wanted.current);
    };
    const canvas = canvasRef.current;
    const pen = canvas?.getContext('2d');
    if (reduced || !canvas || !pen || (running.current === 0 && location.pathname === drawn.current.pathname)) {
      show();
      return;
    }
    // Already on its way: it will pick up the newest page when covered.
    if (running.current !== 0) return;

    // Scroll is always reset on a new page, so the browser putting back the
    // old position would only be seen as a jump before the cover lands.
    window.history.scrollRestoration = 'manual';
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.display = 'block';
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);

    const side = Math.max(width / 18, 44);
    const cells: { x: number; y: number; at: number }[] = [];
    for (let y = 0; y < height; y += side) {
      for (let x = 0; x < width; x += side) {
        const across = (x / width) * 0.55 + (1 - y / height) * 0.2;
        cells.push({ x, y, at: across + Math.random() * 0.25 });
      }
    }
    const size = clamp(width * 0.11, 52, 168);

    const goodbye: Goodbye = { hold: 0 };
    window.dispatchEvent(new CustomEvent('leaving', { detail: goodbye }));
    let phase: 'hold' | 'cover' | 'sit' | 'clear' = goodbye.hold > 0 ? 'hold' : 'cover';
    let began = performance.now();
    const step = (now: number) => {
      const passed = (now - began) / 1000;
      const stayed = wanted.current.pathname === drawn.current.pathname;
      if (phase === 'hold') {
        if (stayed) {
          goodbye.cancel?.();
          show();
          running.current = 0;
          canvas.style.display = 'none';
          return;
        }
        if (passed >= goodbye.hold) {
          phase = 'cover';
          began = now;
        }
        running.current = requestAnimationFrame(step);
        return;
      }
      const share = clamp(passed / (phase === 'cover' ? COVER : phase === 'sit' ? SIT : CLEAR));
      pen.clearRect(0, 0, width, height);
      cells.forEach(({ x, y, at }) => {
        const since = phase === 'sit' ? 1 : share * 1.16 - at;
        const on = phase === 'clear' ? since < 0 : since > 0;
        if (!on) return;
        const lit = phase === 'cover' && since < 0.13;
        const leaving = phase === 'clear' && since > -0.1;
        pen.fillStyle = lit || leaving ? '#f6f6f6' : '#111114';
        pen.fillRect(Math.floor(x), Math.floor(y), Math.ceil(side) + 1, Math.ceil(side) + 1);
      });
      const name = NAMES[wanted.current.pathname] ?? '';
      const strength = phase === 'cover' ? clamp(share * 2.4 - 1.4) : phase === 'sit' ? 1 : clamp(1 - share * 3);
      if (name && strength > 0) {
        pen.globalAlpha = strength;
        pen.fillStyle = '#f6f6f6';
        pen.font = `500 ${size}px Inter, sans-serif`;
        pen.letterSpacing = '-0.035em';
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        pen.fillText(name, width / 2, height / 2);
        pen.globalAlpha = 1;
      }

      if (share >= 1) {
        began = now;
        if (phase === 'cover') {
          if (stayed) goodbye.cancel?.();
          show();
          phase = 'sit';
        } else if (phase === 'sit') {
          if (drawn.current !== wanted.current) show();
          phase = 'clear';
        } else if (drawn.current !== wanted.current) {
          phase = 'cover';
        } else {
          running.current = 0;
          canvas.style.display = 'none';
          return;
        }
      }
      running.current = requestAnimationFrame(step);
    };
    running.current = requestAnimationFrame(step);
  }, [location, reduced]);

  useEffect(
    () => () => {
      cancelAnimationFrame(running.current);
      running.current = 0;
    },
    [],
  );

  return (
    <>
      {children(shown)}
      <canvas ref={canvasRef} aria-hidden="true" className="fixed inset-0 z-[9000] hidden h-full w-full" />
    </>
  );
};

export default PixelWipe;
