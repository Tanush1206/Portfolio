import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { personalInfo } from '../data/personal';
import type { Goodbye } from './fx/PixelWipe';
import delhi from './world/delhi.webp';
import delhiTall from './world/delhi-tall.webp';
import moonWide from './world/moon.webp';
import moonTall from './world/moon-tall.webp';
import { PLACES } from './world/places';
import type { World } from './world/scene';
import { ButtonLink } from './ui';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * The front door: a planet small enough to ride round, with him riding
 * round it. Every page is a place beside the road, and the button in the
 * corner turns the whole world into the Moon.
 *
 * It opens in the black and white of the rest of the site. Colour floods out
 * of the bike, and goes back into it when somebody leaves for another page.
 *
 * The three.js half is fetched only here, so no other page pays for it.
 */
const LandingPage = () => {
  const hostRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hornRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const worldRef = useRef<World | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const [moon, setMoon] = useState(false);
  const [peep, setPeep] = useState(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const horn = hornRef.current;
    if (!host || !canvas || !horn) return undefined;
    let gone = false;
    import('./world/scene')
      .then(({ createWorld }) =>
        gone
          ? null
          : createWorld({ canvas, host, horn, still: reduced, links: linksRef.current.filter((link) => link !== null) }),
      )
      .then((world) => {
        if (gone) {
          world?.stop();
          return;
        }
        worldRef.current = world;
        setState('ready');
      })
      .catch((reason) => {
        console.warn('The 3D scene could not start, showing a picture of it instead.', reason);
        if (!gone) setState('flat');
      });
    return () => {
      gone = true;
      worldRef.current?.stop();
      worldRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    const onLeaving = (event: Event) => {
      const world = worldRef.current;
      if (!world || reduced) return;
      world.setColour(false);
      Object.assign((event as CustomEvent<Goodbye>).detail, { hold: 0.62, cancel: () => world.setColour(true) });
    };
    window.addEventListener('leaving', onLeaving);
    return () => window.removeEventListener('leaving', onLeaving);
  }, [reduced]);

  useEffect(() => {
    worldRef.current?.setMoon(moon);
    // The bar reads the colour of whatever is under it.
    window.dispatchEvent(new Event('bandchange'));
  }, [moon, state]);

  return (
    <main className="w-full">
      <section
        ref={hostRef}
        data-theme={moon ? 'dark' : 'light'}
        data-band=""
        className="relative h-[100svh] min-h-[30rem] touch-pan-y select-none overflow-hidden bg-bg text-fg transition-colors duration-1000"
      >
        <h1 className="sr-only">{personalInfo.name}</h1>

        {state === 'flat' ? (
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet={moon ? moonTall : delhiTall} />
            <img
              src={moon ? moonWide : delhi}
              alt={`${personalInfo.name} riding a motorbike round a tiny planet`}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
        ) : (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full cursor-grab transition-opacity duration-700 active:cursor-grabbing ${
              state === 'ready' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        {state === 'loading' && (
          <p className="kicker absolute inset-0 grid animate-pulse place-items-center !text-fg">Kick-starting the bike</p>
        )}

        {/* The scene keeps these over the signs and the bike. */}
        <div className={state === 'ready' ? '' : 'invisible'}>
          {PLACES.map(({ to, label }, index) => (
            <Link
              key={to}
              ref={(node) => (linksRef.current[index] = node)}
              to={to}
              draggable={false}
              data-mouse-content={`Stop at ${label}`}
              onPointerEnter={() => worldRef.current?.linger(true)}
              onPointerLeave={() => worldRef.current?.linger(false)}
              className="invisible absolute left-0 top-0 rounded-2xl"
            >
              <span className="sr-only">{label}</span>
            </Link>
          ))}
          <button
            ref={hornRef}
            type="button"
            data-mouse-content="Honk"
            onClick={() => {
              worldRef.current?.honk();
              setPeep((count) => count + 1);
            }}
            className="absolute left-0 top-0 rounded-3xl"
          >
            <span className="sr-only">Honk the horn</span>
            {peep > 0 && (
              <span key={peep} aria-hidden="true" className="peep">
                {moon ? 'Beep boop!' : 'Peep peep!'}
              </span>
            )}
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-shell items-end justify-between gap-4 px-5 pb-7 sm:px-8 lg:px-12 lg:pb-9">
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink to="/home">Enter the site</ButtonLink>
            {state === 'ready' && !reduced && <p className="kicker hidden rounded-full bg-bg/80 px-4 py-2 !text-fg md:block">Scroll or drag to ride</p>}
          </div>
          <button
            type="button"
            onClick={() => setMoon((value) => !value)}
            data-mouse-content={moon ? 'Back to Delhi' : 'Go to the Moon'}
            aria-label={moon ? 'Back to Delhi' : 'Go to the Moon'}
            className="pointer-events-auto grid h-16 w-16 shrink-0 place-items-center rounded-full border-[3px] border-[#1c1626] bg-[#fff6dd] text-[#1c1626] shadow-[0_5px_0_#1c1626] transition-transform duration-200 hover:-translate-y-1 active:translate-y-1 active:shadow-[0_1px_0_#1c1626]"
          >
            {moon ? <Bike /> : <Crescent />}
          </button>
        </div>
      </section>
    </main>
  );
};

const Crescent = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-9 w-9" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
    <path d="M20 4a12.5 12.5 0 1 0 8 17A11 11 0 0 1 20 4Z" fill="#c9bcff" />
    <circle cx="11" cy="17" r="2" fill="#a593f0" stroke="none" />
    <circle cx="16" cy="24" r="1.5" fill="#a593f0" stroke="none" />
  </svg>
);

const Bike = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="7" cy="21.5" r="4.8" fill="#fff6dd" />
    <circle cx="25" cy="21.5" r="4.8" fill="#fff6dd" />
    <path d="M7 21.5h9l4-7M25 21.5 20.5 9H17" />
    <path d="M12.5 14.5q1.5-4 5-4h3.2l1.3 4.2-4 2.3h-3.5Z" fill="#e8452f" />
    <path d="M4.5 14.2h8.5" strokeWidth="3" />
  </svg>
);

export default LandingPage;
