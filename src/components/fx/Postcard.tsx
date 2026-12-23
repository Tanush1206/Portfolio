import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { useInView } from 'framer-motion';
import { personalInfo } from '../../data/personal';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import delhi from '../world/delhi.webp';
import delhiTall from '../world/delhi-tall.webp';

/** Milliseconds the picture is looked at before the card turns itself over. */
const LOOK = 1000;
/** How far it leans towards the pointer, in degrees. */
const LEAN = 5;

const CITY = personalInfo.location.split(',')[0];

/**
 * A postcard with the landing page on the front and room to write on the
 * back. It arrives picture up and turns over once it is on screen. `over`
 * turns it back to the picture, and `gone` is while it is in the post: when
 * that ends, a fresh one arrives the same way.
 *
 * `children` is the writing side. It cannot be reached while it faces away.
 */
const Postcard = ({ over, gone, children }: { over: boolean; gone: boolean; children: ReactNode }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const seen = useInView(hostRef, { once: true, amount: 0.3 });
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    if (gone) {
      setTurned(false);
      return undefined;
    }
    if (!seen) return undefined;
    const timer = window.setTimeout(() => setTurned(true), LOOK);
    return () => window.clearTimeout(timer);
  }, [seen, gone]);

  const side = gone ? 'gone' : over || !(turned || reduced) ? 'picture' : 'writing';

  useEffect(() => {
    if (backRef.current) backRef.current.inert = side !== 'writing';
  }, [side]);

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    const tilt = tiltRef.current;
    if (!tilt || reduced || event.pointerType !== 'mouse') return;
    // It is held still while somebody writes on it.
    const still = event.type === 'pointerleave' || tilt.contains(document.activeElement);
    const box = event.currentTarget.getBoundingClientRect();
    const x = still ? 0 : (event.clientX - box.left) / box.width - 0.5;
    const y = still ? 0 : (event.clientY - box.top) / box.height - 0.5;
    tilt.style.setProperty('--rx', `${(-y * LEAN).toFixed(2)}deg`);
    tilt.style.setProperty('--ry', `${(x * LEAN).toFixed(2)}deg`);
  };

  return (
    <div ref={hostRef} data-side={side} onPointerMove={lean} onPointerLeave={lean} className="postcard">
      <div className="postcard-turn">
        <div ref={tiltRef} className="postcard-tilt">
          <div ref={backRef} className="postcard-face postcard-edge">
            {children}
          </div>
          <div aria-hidden="true" className="postcard-face pointer-events-none absolute inset-0 overflow-hidden bg-white p-3 [transform:rotateY(180deg)]">
            <div className="relative h-full overflow-hidden rounded">
              <picture>
                <source media="(max-width: 639px)" srcSet={delhiTall} />
                <img src={delhi} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_28%] sm:object-center" />
              </picture>
              <p className="absolute bottom-4 left-5 font-chalk text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.85] text-white [text-shadow:0_3px_0_#1c1626,0_0_14px_rgb(28_22_38/0.55)]">
                <span className="block text-[0.55em]">Greetings from</span>
                {CITY}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const today = () =>
  new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date()).toUpperCase();

/** His stamp, and the mark that lands across it when the card is posted. */
export const Stamp = ({ marked }: { marked: boolean }) => (
  <div aria-hidden="true" className="relative shrink-0">
    <div className="stamp">
      <div className="relative h-full overflow-hidden bg-[#e8452f]">
        <img src="/character/center.webp" alt="" width="770" height="712" className="absolute bottom-0 left-1/2 w-[6.4rem] max-w-none -translate-x-1/2" />
        <span className="absolute inset-x-0 top-1 text-center font-mono-accent text-[0.55rem] font-semibold tracking-[0.1em] text-white">{CITY.toUpperCase()}</span>
      </div>
    </div>
    {marked && (
      <svg viewBox="0 0 260 130" className="postmark absolute -left-20 top-4 w-60 max-w-none mix-blend-multiply" fill="none" stroke="#111114" strokeWidth="3">
        {[34, 52, 70, 88].map((y) => (
          <path key={y} d={`M126 ${y}q16-12 32 0t32 0 32 0 32 0`} />
        ))}
        <circle cx="65" cy="65" r="60" />
        <circle cx="65" cy="65" r="40" strokeWidth="1.8" />
        <path id="postmark-rim" d="M65 65m-45 0a45 45 0 0 1 90 0" stroke="none" />
        <g fill="#111114" stroke="none" className="font-mono-accent" fontWeight="600" textAnchor="middle">
          <text fontSize="13" letterSpacing="2">
            <textPath href="#postmark-rim" startOffset="50%">
              {CITY.toUpperCase()}
            </textPath>
          </text>
          <text x="65" y="63" fontSize="14">
            {today().slice(0, 6)}
          </text>
          <text x="65" y="81" fontSize="14">
            {today().slice(-4)}
          </text>
        </g>
      </svg>
    )}
  </div>
);

export default Postcard;
