import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { personalInfo } from '../../data/personal';
import type { Project } from '../../data/projects';
import CaseStudy from '../CaseStudy';
import ProjectGrid from '../ProjectGrid';
import { ProjectLinks } from '../ProjectLinks';
import { Shell } from '../ui';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import type { RoadCar, Spot } from './roadCar';
import { clamp, ease, smooth } from './whileSeen';

const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');
/** The first sentence is the pitch; the rest belongs on the project page. */
const pitch = (text: string) => text.split(/(?<=[A-Za-z0-9)])\.\s/)[0].replace(/\.$/, '');

/** How far the page tips over, in degrees. */
const TILT = 63;
/** Share of a screen spent tipping before the drive proper begins. */
const TIP = 0.75;
/** Milliseconds without scrolling before the road stands up to be read. */
const PAUSE = 320;

/** With the car on it, the road waits for the pin to go in: as long as `PINNED` in roadCar.ts. */
const PINNED = 470;

/**
 * Where there is room for the car on each panel: the gap above the title, to
 * the right of the number, or under the words on the last one. A phone on its
 * side has no such gap, but plenty beside the buttons.
 */
const parking = (panels: HTMLElement[], width: number, height: number): { size: number; spots: Spot[] } => {
  const gaps = panels.map((panel) => {
    const [over, under, buttons] = ['[data-over]', '[data-under]', '[data-buttons]'].map((name) =>
      panel.querySelector<HTMLElement>(name),
    );
    const foot = panel.offsetTop + panel.offsetHeight;
    const top = over ? foot - over.offsetTop - over.offsetHeight : panel.offsetHeight;
    const bottom = under ? foot - under.offsetTop : 0;
    const low = buttons ? foot - buttons.offsetTop - buttons.offsetHeight / 2 : top / 2;
    return { top, bottom, low };
  });
  const room = Math.min(...gaps.map(({ top, bottom }) => top - bottom));
  const tight = room < 90 && height < 500;
  const size = tight ? Math.min(width * 0.13, 110) : clamp(Math.min(room * 1.15, width * 0.4, height * 0.33), 88, 340);
  // Whatever sticks up from the page looks bigger, and further from the eye
  // of the lens: `.road` in index.css, half way across and 26% up.
  const swell = 1 + (size * 0.11) / (height * 0.62);
  return {
    size,
    spots: gaps.map(({ top, bottom, low }) => {
      const across = tight || top - bottom < size * 1.2;
      return {
        x: (width / 2 - Math.max(width * 0.07, 22) - size * (across ? 0.55 : 0.42)) / swell,
        up: height * 0.26 + ((tight ? low : (top + bottom) / 2) - height * 0.26) / swell,
        across,
      };
    }),
  };
};

/**
 * Projects as a road. Scrolling drops the page flat and drives over it,
 * towards a sun that sets as you go, with a small car in front. Stop, and it
 * pulls up at the nearest project, a pin goes in, and the project stands up
 * straight and fills the screen until you move again.
 *
 * The panels are ordinary elements on one plane that CSS perspective lays
 * down, so the links work and the text stays text. The near edge of the
 * plane sits exactly on the bottom of the screen, which keeps every panel
 * at or below its natural size and therefore sharp.
 *
 * With reduced motion the same projects are a grid.
 */
const PageRoad = ({ items }: { items: Project[] }) => {
  const bandRef = useRef<HTMLElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const sunRef = useRef<HTMLDivElement>(null);
  const duskRef = useRef<HTMLDivElement>(null);
  const hillsRef = useRef<HTMLDivElement>(null);
  const finishRef = useRef<HTMLLIElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [travel, setTravel] = useState(0);
  const [open, setOpen] = useState<Project | null>(null);
  const { hash } = useLocation();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const plane = planeRef.current;
    if (reduced || !plane) return undefined;
    // The drive ends with the last panel under the wheels.
    const measure = () => {
      const finish = finishRef.current;
      if (finish) setTravel(plane.offsetHeight - finish.offsetTop - finish.offsetHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(plane);
    measure();
    return () => observer.disconnect();
  }, [reduced]);

  useEffect(() => {
    const band = bandRef.current;
    const plane = planeRef.current;
    const canvas = canvasRef.current;
    if (reduced || !band || !plane || !canvas || travel === 0) return undefined;

    let raf = 0;
    let car: RoadCar | null = null;
    let gone = false;
    let previous = 0;
    let scrolledAt = -PAUSE;
    let tilt = 0;
    let shown = -1;

    /** Where each panel fills the screen, nearest first in the array. */
    const panels = [...plane.querySelectorAll<HTMLElement>('[data-panel]')];
    const stops = panels.map((panel) => ({
      at: plane.offsetHeight - panel.offsetTop - panel.offsetHeight,
      theme: panel.dataset.theme ?? 'light',
    }));

    const paint = (now: number) => {
      raf = 0;
      const dt = clamp((now - previous) / 1000, 0, 0.05);
      previous = now;
      const { top } = band.getBoundingClientRect();
      const screen = window.innerHeight;
      if (top > screen || top + band.offsetHeight < 0) return;

      const passed = -top;
      const tip = screen * TIP;
      const drive = clamp(passed - tip * 0.55, 0, travel);
      const stop = stops.reduce((best, next) =>
        Math.abs(next.at - drive) < Math.abs(best.at - drive) ? next : best,
      );

      // Scrolling lays the road down. Stopping stands the nearest project up
      // straight, full screen, and it stays that way until the next scroll.
      const idle = now - scrolledAt;
      const moving = idle < PAUSE;
      const place = moving ? drive : stop.at;
      const lean = idle < (car ? PINNED : PAUSE) ? smooth(clamp(passed / tip)) : 0;
      shown = shown < 0 ? place : shown + (place - shown) * ease(dt, moving ? 0.07 : 0.16);
      tilt += (lean - tilt) * ease(dt, moving ? 0.14 : 0.2);
      if (lean === 0 && tilt < 0.0015) tilt = 0;
      if (!moving && Math.abs(place - shown) < 0.4) shown = place;

      const progress = shown / travel;
      plane.style.transform = `translateX(-50%) rotateX(${tilt * TILT}deg) translateY(${shown}px)`;
      if (sunRef.current) sunRef.current.style.transform = `translate(-50%, ${progress * 150}%)`;
      const dusk = smooth(clamp((progress - 0.25) / 0.7));
      if (duskRef.current) duskRef.current.style.opacity = String(dusk);
      if (hillsRef.current) {
        hillsRef.current.style.transform = `scale(${1 + progress * 0.07})`;
        hillsRef.current.style.filter = `brightness(${1 - dusk * 0.74})`;
      }

      // The header reads this to decide which colour it has to be: the
      // panel's while one is standing under it, the sky's otherwise.
      const theme = tilt < 0.16 ? stop.theme : progress > 0.62 ? 'dark' : 'light';
      if (band.dataset.theme !== theme) {
        band.dataset.theme = theme;
        window.dispatchEvent(new Event('bandchange'));
      }

      const driving = car?.drive({ dt, idle, shown, tilt, stop: stops.indexOf(stop) }) ?? false;
      if (moving || driving || tilt !== 0 || shown !== place) raf = requestAnimationFrame(paint);
    };
    const wake = () => {
      if (raf !== 0) return;
      previous = performance.now();
      raf = requestAnimationFrame(paint);
    };
    const onScroll = () => {
      scrolledAt = performance.now();
      wake();
    };

    const lay = () => {
      const { size, spots } = parking(panels, plane.offsetWidth, window.innerHeight);
      car?.lay(size, stops.map(({ at }) => at), spots);
      wake();
    };
    // Fetched when the road comes near. Without WebGL it is a road without a car.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void import('./roadCar')
          .then(({ createRoadCar }) => createRoadCar(canvas, canvas.parentElement as HTMLElement, TILT))
          .then((made) => {
            if (gone) return made.dispose();
            car = made;
            return lay();
          })
          .catch((reason) => console.warn('The road has no car.', reason));
      },
      { rootMargin: '150% 0px' },
    );
    near.observe(band);
    // The titles take up different room once the fonts are in.
    void document.fonts?.ready.then(() => {
      if (!gone) lay();
    });

    wake();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', lay);
    return () => {
      gone = true;
      near.disconnect();
      car?.dispose();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', lay);
      cancelAnimationFrame(raf);
    };
  }, [reduced, travel]);

  /** Where on the page a panel stands up, for the keyboard and for links. */
  const driveTo = useCallback(
    (panel: HTMLElement, behavior: ScrollBehavior = 'smooth') => {
      const band = bandRef.current;
      const plane = planeRef.current;
      if (!band || !plane) return;
      const at = plane.offsetHeight - panel.offsetTop - panel.offsetHeight;
      const top = band.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + window.innerHeight * TIP * 0.55 + Math.min(at, travel), behavior });
    },
    [travel],
  );

  // A link such as /projects#atw goes straight to that project.
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    const panel = id && travel > 0 && planeRef.current?.querySelector<HTMLElement>(`[data-panel="${CSS.escape(id)}"]`);
    if (panel) driveTo(panel, 'instant');
  }, [hash, travel, driveTo]);

  if (reduced) {
    return (
      <section data-theme="light" data-band="" aria-label="Every project" className="section py-24 md:py-32">
        <Shell>
          <ProjectGrid items={items} onOpen={setOpen} />
          <a href={personalInfo.github} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-12">
            GitHub profile
          </a>
        </Shell>
        <CaseStudy project={open} onClose={() => setOpen(null)} />
      </section>
    );
  }

  return (
    <section
      ref={bandRef}
      data-theme="light"
      data-band=""
      aria-label="Every project"
      className="relative bg-[#d5d5d9]"
      style={{ height: `calc(100svh + ${travel}px + ${TIP * 55 + 20}svh)` }}
    >
      <div className="road sticky top-0 h-[100svh] overflow-hidden">
        {/* Sky, sun, hills and ground, each a flat layer. */}
        <div aria-hidden="true" className="absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(#c3c3ca,#f3f3f4_40%)]" />
          <div
            ref={duskRef}
            className="absolute inset-0 bg-[linear-gradient(#111114,#3a3a42_24%,#8b8b94_40%)] opacity-0"
          />
          <div
            ref={sunRef}
            className="absolute left-[64%] top-[14%] aspect-square w-[clamp(5rem,11vw,10rem)] rounded-full bg-white shadow-[0_0_90px_30px_rgba(255,255,255,0.55)]"
            style={{ transform: 'translate(-50%, 0)' }}
          />
          <div ref={hillsRef} className="absolute inset-0 origin-[50%_40%]">
            <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="absolute inset-x-0 top-[20%] h-[24%] w-full">
              <path fill="#a9a9b1" d="M0 170C120 120 210 150 330 118C420 92 470 150 590 158C700 166 760 120 860 130C980 142 1040 70 1150 96C1260 122 1340 90 1440 128V300H0Z" />
              <path fill="#7d7d86" d="M0 110C90 60 190 88 280 158C360 220 470 214 590 224C720 234 800 218 900 200C980 184 1040 108 1100 84C1150 66 1190 128 1260 170C1330 210 1390 190 1440 176V300H0Z" />
              <path fill="#55555d" d="M0 190C80 158 170 170 260 220C340 262 440 262 560 268C760 278 900 268 1010 250C1120 230 1200 196 1290 214C1360 228 1410 232 1440 226V300H0Z" />
            </svg>
            <div className="absolute inset-x-0 bottom-0 top-[43.5%] bg-[linear-gradient(#55555d,#2b2b31_30%,#1a1a1e)]" />
          </div>
        </div>

        <div
          ref={planeRef}
          className="absolute bottom-0 left-1/2 w-full origin-bottom will-change-transform"
          style={{ transform: 'translateX(-50%)' }}
        >
          <ol className="flex flex-col-reverse shadow-[0_0_80px_rgba(0,0,0,0.45)]">
            {items.map((project, index) => {
              const theme = index % 2 === 0 ? 'light' : 'dark';
              return (
                <li
                  key={project.id}
                  data-panel={project.id}
                  data-theme={theme}
                >
                  <article
                    onFocus={(event) => {
                      const panel = event.currentTarget.parentElement as HTMLElement;
                      if (event.target.matches(':focus-visible')) driveTo(panel);
                    }}
                    className="flex min-h-[100svh] flex-col justify-between bg-bg px-6 pb-8 pt-20 text-fg sm:px-14 sm:pb-14 sm:pt-28 lg:px-24 low:pb-6 low:pt-[5.25rem]"
                  >
                    <div className="flex items-start justify-between gap-6">
                      <span className="display tabular text-[clamp(4rem,min(17vw,26svh),14rem)] !leading-[0.75] low:text-[3rem]">
                        {pad(index + 1)}
                      </span>
                      <span data-over="" className="mt-2 text-right font-mono-accent text-[clamp(0.8rem,1.8vw,1.4rem)] uppercase tracking-[0.1em] text-muted">
                        {readable(project.status)}
                      </span>
                    </div>
                    <div data-under="" className="mt-6 sm:mt-10 low:mt-4">
                      <h3 className="display text-[clamp(2.1rem,min(7.2vw,11svh),5.9rem)] !font-semibold">{readable(project.title)}</h3>
                      <p className="mt-6 line-clamp-4 max-w-[46rem] text-[clamp(1.05rem,min(2.1vw,2.9svh),1.6rem)] leading-snug text-muted low:mt-3 low:line-clamp-2">
                        {pitch(project.description)}.
                      </p>
                      <div data-buttons="" className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8 low:mt-4">
                        <button type="button" onClick={() => setOpen(project)} className="btn">
                          Read the full story
                        </button>
                        <ProjectLinks project={project} quiet />
                        <span className="hidden gap-x-6 font-mono-accent text-[clamp(0.75rem,1.1vw,0.95rem)] uppercase tracking-[0.08em] text-muted lg:ml-auto lg:flex">
                          {project.tags.slice(0, 3).map((tag) => (
                            <span key={tag}>{readable(tag)}</span>
                          ))}
                        </span>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}

            <li ref={finishRef} data-panel="" data-theme={items.length % 2 === 0 ? 'light' : 'dark'}>
              <a
                href={personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) driveTo(event.currentTarget.parentElement as HTMLElement);
                }}
                data-mouse-content="Open GitHub"
                className="flex min-h-[100svh] flex-col items-center justify-center bg-bg px-6 py-16 text-center text-fg"
              >
                <span className="font-mono-accent text-[clamp(0.8rem,1.8vw,1.4rem)] uppercase tracking-[0.1em] text-muted">
                  Read the code
                </span>
                <span data-over="" className="display mt-6 text-[clamp(3rem,11vw,9rem)] !font-semibold">
                  GitHub profile ↗
                </span>
              </a>
            </li>

            {/* Open road beyond the last panel, all the way to the horizon. */}
            <li
              aria-hidden="true"
              className="h-[420svh] bg-[linear-gradient(0deg,#1b1b1f,transparent)]"
            >
              <span className="mx-auto block h-full w-3 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.75)_0_90px,transparent_90px_220px)]" />
            </li>
          </ol>
        </div>
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>
      <CaseStudy project={open} onClose={() => setOpen(null)} />
    </section>
  );
};

export default PageRoad;
