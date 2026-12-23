import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import ParticlePortrait from './ParticlePortrait';
import { clamp, ease, smooth, whileSeen } from './whileSeen';

/** Widths of the capitals at 1em, near enough for the first paint. */
const FIRST_GUESS = 4.35;

/**
 * A word as wide as the page, made of rubber. The letters under the pointer
 * grow and the rest give way, so it always fills the width exactly. He stands
 * behind it, comes up as it is scrolled to, and watches the pointer.
 */
const ElasticName = ({ word }: { word: string }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const himRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const reduced = usePrefersReducedMotion();

  // He is only fetched once somebody is on the way down here.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || near) return undefined;
    const sight = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '600px' });
    sight.observe(stage);
    return () => sight.disconnect();
  }, [near]);

  useEffect(() => {
    const stage = stageRef.current;
    const row = rowRef.current;
    const him = himRef.current;
    if (!stage || !row || !him) return undefined;
    const letters = [...row.children].map((node) => ({
      node: node as HTMLElement,
      natural: 1,
      wide: 1,
      tall: reduced ? 1 : 0,
      wideSpeed: 0,
      tallSpeed: 0,
    }));
    let width = 0;
    let total = 1;
    const pointer = { x: -9999, near: 0 };
    let shown = 0;

    const lay = () => {
      const share = width / letters.reduce((sum, { natural, wide }) => sum + natural * wide, 0);
      let left = 0;
      letters.forEach((letter) => {
        const across = letter.wide * share;
        letter.node.style.transform = `translate3d(${left}px, 0, 0) scale(${across}, ${Math.max(letter.tall, 0.001)})`;
        left += letter.natural * across;
      });
    };
    const measure = () => {
      width = row.clientWidth;
      letters.forEach((letter) => {
        letter.natural = letter.node.offsetWidth;
      });
      total = letters.reduce((sum, { natural }) => sum + natural, 0);
      // The type is set so that, at rest, nothing needs stretching.
      const size = parseFloat(getComputedStyle(row).fontSize) * (width / total);
      if (Math.abs(width / total - 1) > 0.004) {
        row.style.fontSize = `${size}px`;
        letters.forEach((letter) => {
          letter.natural = letter.node.offsetWidth;
        });
      }
      lay();
    };

    const frame = (dt: number) => {
      const rect = stage.getBoundingClientRect();
      const seen = clamp((window.innerHeight - rect.top) / rect.height);
      shown += (seen - shown) * ease(dt, 0.16);
      him.style.transform = `translate(-50%, ${(1 - smooth(clamp((shown - 0.25) / 0.7))) * 78}%)`;

      let left = 0;
      letters.forEach((letter, index) => {
        const middle = left + letter.natural / 2;
        left += letter.natural;
        const close = Math.exp(-(((pointer.x - middle) / (width * 0.15)) ** 2)) * pointer.near;
        const wide = 1 + close * 1.25;
        const tall = seen > 0.18 + index * 0.05 ? 1 + close * 0.3 : 0;
        const step = Math.min(dt, 0.02);
        letter.wideSpeed += ((wide - letter.wide) * 190 - letter.wideSpeed * 13) * step;
        letter.wide = Math.max(letter.wide + letter.wideSpeed * step, 0.2);
        letter.tallSpeed += ((tall - letter.tall) * 170 - letter.tallSpeed * 11) * step;
        letter.tall += letter.tallSpeed * step;
      });
      lay();
    };

    const onMove = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.near = event.clientY > rect.bottom - row.clientHeight * 1.25 ? 1 : 0;
    };
    const onLeave = () => {
      pointer.near = 0;
    };
    const onDown = (event: PointerEvent) => {
      const at = event.clientX - stage.getBoundingClientRect().left;
      let left = 0;
      letters.forEach((letter) => {
        const away = Math.abs(at - (left + letter.natural / 2)) / width;
        left += letter.natural;
        letter.tallSpeed -= 9 * Math.exp(-away * 5);
      });
    };

    const shape = new ResizeObserver(measure);
    shape.observe(row);
    void document.fonts?.ready.then(measure);
    measure();
    if (reduced) return () => shape.disconnect();
    const stop = whileSeen(stage, frame);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('pointerdown', onDown);
    return () => {
      stop();
      shape.disconnect();
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('pointerdown', onDown);
    };
  }, [reduced]);

  return (
    <div ref={stageRef} className="relative isolate h-[clamp(15rem,40vw,39rem)] select-none overflow-hidden">
      <div ref={himRef} className="absolute bottom-0 left-1/2 w-[clamp(15rem,38vw,38rem)] -translate-x-1/2">
        {near && <ParticlePortrait stage={stageRef} className="w-full" />}
      </div>
      <div
        ref={rowRef}
        aria-hidden="true"
        className="absolute inset-x-0 bottom-[-0.045em] h-[0.78em] whitespace-nowrap font-extrabold leading-none text-fg"
        style={{ fontSize: `${100 / FIRST_GUESS}vw` }}
      >
        {[...word].map((letter, index) => (
          <span key={index} className="absolute bottom-0 left-0 block h-[0.78em] origin-bottom-left">
            {/* The line box is taller than a capital. Pull it down to the ink. */}
            <span className="relative -top-[0.1em] block">{letter}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

export default ElasticName;
