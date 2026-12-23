import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { dropPieces } from './fx/gravity';
import LineReveal from './fx/LineReveal';
import ParticlePortrait from './fx/ParticlePortrait';
import { ButtonLink, Reveal, Shell } from './ui';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

const HEADLINE = 'I build machine\nlearning that\nreaches production';

/**
 * The opening band: what he does, him, and one way in. Everything else has
 * a page of its own. All of it is on screen at load, so nothing here waits
 * for a scroll.
 *
 * A click on anything that is not a link switches gravity on. Everything
 * marked `data-drop` falls and can be thrown about, and he falls with it.
 */
const Hero = () => {
  const stageRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<((instant?: boolean) => Promise<void>) | null>(null);
  const busyRef = useRef(false);
  const [fallen, setFallen] = useState(false);
  const reduced = usePrefersReducedMotion();

  const drop = useCallback(
    async (event: MouseEvent<HTMLElement>) => {
      const stage = stageRef.current;
      if (reduced || !stage || busyRef.current || restoreRef.current) return;
      const target = event.target as Element;
      if (target.closest('a, button')) return;
      // Somebody selecting the text did not ask for it to fall.
      if (window.getSelection()?.isCollapsed === false) return;
      // A click on him blows him apart instead.
      const { clientX: x, clientY: y } = event;
      const him = stage.querySelector('[role="img"]')?.getBoundingClientRect();
      const onHim = him && x > him.left && x < him.right && y > him.top && y < him.bottom;
      if (onHim && !target.closest('[data-drop]')) return;

      busyRef.current = true;
      const rect = stage.getBoundingClientRect();
      try {
        restoreRef.current = await dropPieces(stage, { x: x - rect.left, y: y - rect.top });
        setFallen(true);
      } finally {
        busyRef.current = false;
      }
    },
    [reduced],
  );

  const restore = useCallback(async (instant = false) => {
    const putBack = restoreRef.current;
    if (!putBack || busyRef.current) return;
    busyRef.current = true;
    setFallen(false);
    await putBack(instant);
    restoreRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!fallen || !stage) return undefined;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') void restore();
    };
    // Tidy up unseen once it is scrolled past, and never lay a resized page
    // out around pieces measured at the old size.
    const gone = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) void restore(true);
    });
    const width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== width) void restore(true);
    };
    gone.observe(stage);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      gone.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [fallen, restore]);

  useEffect(() => () => void restoreRef.current?.(true), []);

  return (
    <section
      ref={stageRef}
      data-theme="dark"
      data-band=""
      onClick={drop}
      className="section isolate flex min-h-[100svh] flex-col overflow-hidden pt-24"
    >
      {/* He stands on the bottom edge of the screen, clear of the words. */}
      <ParticlePortrait
        stage={stageRef}
        fallen={fallen}
        className="absolute bottom-0 left-1/2 w-[min(112vw,43svh)] -translate-x-1/2 sm:w-[min(90vw,58svh)] side:left-auto side:right-[max(0px,calc((100vw_-_110rem)/2))] side:w-[min(50vw,88svh,50rem)] side:translate-x-0"
      />

      <Shell className="flex flex-col side:flex-1 side:justify-center">
        <div
          data-drop="letters"
          data-mouse-content={reduced ? undefined : 'Click to drop'}
          // Only the words themselves answer the pointer. Their lines run the
          // full width, and he is standing at the end of them.
          className="pointer-events-none [&_.w-fit]:pointer-events-auto"
        >
          <LineReveal
            as="h1"
            text={HEADLINE}
            delay={0.1}
            stagger={0.06}
            immediate
            className="display text-[clamp(2.75rem,9.5vw,6rem)] side:text-[clamp(2.5rem,min(6.4vw,13.5svh),6.5rem)]"
          />
        </div>
      </Shell>

      <Shell className="mt-6 pb-[min(40svh,100vw)] sm:pb-[52svh] side:mt-0 side:pb-12 low:pb-8">
        <Reveal immediate delay={0.2} className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
          <ButtonLink to="/projects" drops>
            Selected work
          </ButtonLink>
          <p data-drop="" className="max-w-xs text-[0.9375rem] leading-relaxed text-muted">
            Computer Science undergraduate at BITS Pilani. Open to roles.
          </p>
        </Reveal>
      </Shell>

      {fallen && (
        <div className="absolute inset-x-0 top-24 z-30 flex animate-fade-rise justify-center">
          <button type="button" onClick={() => void restore()} className="btn">
            Put it back
          </button>
        </div>
      )}
    </section>
  );
};

export default Hero;
