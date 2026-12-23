import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { personalInfo } from '../data/personal';
import { dropPieces } from './fx/gravity';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * Rendered outside SiteLayout on purpose: a dead link should not come with
 * a working nav bar wrapped around it. It gets its own minimal chrome.
 *
 * The page is broken, so it breaks: the digits hold for a moment, then drop,
 * and can be thrown about. The way home stays where it is, above them.
 */
const NotFoundPage = () => {
  const stageRef = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const stage = stageRef.current;
    // On a phone held sideways it would land on the words.
    if (reduced || !stage || window.innerHeight < 560) return undefined;
    let left = false;
    let clear: ((instant?: boolean) => Promise<void>) | null = null;
    const timer = window.setTimeout(async () => {
      const undo = await dropPieces(stage, { x: stage.clientWidth / 2, y: 0 });
      if (left) void undo(true);
      else clear = undo;
    }, 1100);
    return () => {
      left = true;
      window.clearTimeout(timer);
      void clear?.(true);
    };
  }, [reduced]);

  return (
  <main ref={stageRef} data-theme="dark" className="section grid min-h-[100svh] place-items-center overflow-hidden px-5">
    <div className="w-full max-w-xl">
      <Link to="/" className="inline-block py-3 text-[0.9375rem] font-medium tracking-tight">
        {personalInfo.name}
      </Link>

      <p data-drop="letters" className="display mt-14 low:mt-4 text-[clamp(4rem,20vw,10rem)]">404</p>

      <div className="mt-10 border-t low:mt-5 border-line pt-8">
        <h1 className="text-lg">This page does not exist.</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
          The link may be broken, or the page may have moved. Everything else is still where you
          left it.
        </p>
      </div>

      <div className="relative z-30 mt-12 flex w-fit flex-wrap gap-3 low:mt-6">
        <Link to="/" className="group btn">
          Back to home
          <span
            aria-hidden="true"
            className="transition-transform duration-300 group-hover:translate-x-1"
          >
            →
          </span>
        </Link>
        <Link to="/projects" className="group btn-ghost">
          See the work
          <span
            aria-hidden="true"
            className="transition-transform duration-300 group-hover:translate-x-1"
          >
            →
          </span>
        </Link>
      </div>
    </div>
  </main>
  );
};

export default NotFoundPage;
