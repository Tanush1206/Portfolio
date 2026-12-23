import { useEffect } from 'react';
import type { RefObject } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp } from './whileSeen';

/**
 * Makes everything marked `data-bend` inside `host` behave like one soft
 * sheet. Scrolling fast bows it, middle ahead of the edges, and stopping lets
 * it wobble back to flat. Slow scrolling leaves it alone.
 */
export const useBend = (host: RefObject<HTMLElement>) => {
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const sheet = host.current;
    if (reduced || !sheet) return undefined;

    let raf = 0;
    let previous = 0;
    let lastY = window.scrollY;
    let pull = 0;
    let bend = 0;
    let speed = 0;

    const frame = (now: number) => {
      // Nothing to measure from on the first frame after a rest.
      const dt = previous === 0 ? 1 / 60 : clamp((now - previous) / 1000, 0.001, 0.034);
      previous = now;
      const scrolled = (window.scrollY - lastY) / dt;
      lastY = window.scrollY;
      pull += (clamp(scrolled / 2000, -1, 1) - pull) * (1 - Math.exp(-dt / 0.06));
      // Under-damped on purpose: the overshoot is the wobble.
      speed += ((pull - bend) * 150 - speed * 9) * dt;
      bend += speed * dt;
      const idle = Math.abs(bend) < 0.002 && Math.abs(speed) < 0.02 && Math.abs(pull) < 0.002;
      const { left, width } = sheet.getBoundingClientRect();
      const pieces = [...sheet.querySelectorAll<HTMLElement>('[data-bend]')];
      // Read every position first, then write, so layout runs once.
      const places = pieces.map((piece) => {
        const box = piece.getBoundingClientRect();
        return (box.left + box.width / 2 - left) / width;
      });
      pieces.forEach((piece, index) => {
        if (idle) {
          piece.style.transform = '';
          return;
        }
        const x = width < 640 ? 0 : (places[index] - 0.5) * 2;
        const lift = (1 - x * x) * bend * -46;
        piece.style.transform = `translateY(${lift}px) skewY(${x * bend * 9}deg) scaleY(${1 + Math.abs(bend) * 0.05})`;
      });
      raf = idle ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => {
      if (raf !== 0) return;
      previous = 0;
      raf = requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      window.removeEventListener('scroll', wake);
      cancelAnimationFrame(raf);
    };
  }, [reduced, host]);
};
