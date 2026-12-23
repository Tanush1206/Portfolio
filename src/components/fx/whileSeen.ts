/**
 * Runs `frame` every animation frame while `node` is on screen, and not at
 * all otherwise. `dt` is in seconds and capped, so coming back from another
 * tab does not arrive as one enormous step. It is never negative either: the
 * first frame can carry a time from just before it was asked for.
 */
export const whileSeen = (node: Element, frame: (dt: number, now: number) => void) => {
  let raf = 0;
  let seen = false;
  let previous = 0;

  const tick = (now: number) => {
    const dt = clamp((now - previous) / 1000, 0, 0.05);
    previous = now;
    frame(dt, now);
    raf = seen ? requestAnimationFrame(tick) : 0;
  };
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen && raf === 0) {
      previous = performance.now();
      raf = requestAnimationFrame(tick);
    }
  });
  sight.observe(node);

  return () => {
    seen = false;
    sight.disconnect();
    cancelAnimationFrame(raf);
  };
};

/** Whether words stand beside the picture or under it. `side:` in the styles. */
export const SIDE = window.matchMedia('(min-width: 1024px) and (min-aspect-ratio: 1/1), (min-width: 560px) and (max-height: 500px)');

export const clamp = (value: number, low = 0, high = 1) => Math.min(Math.max(value, low), high);
export const smooth = (value: number) => value * value * (3 - 2 * value);
/** Share of the way to a target covered in `dt`, whatever the frame rate. */
export const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
