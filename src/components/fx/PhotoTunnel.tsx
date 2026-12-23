import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { smallCopy, fullSize } from './smallCopy';
import { clamp, ease, smooth, whileSeen } from './whileSeen';

export interface Photo {
  image: string;
  date: string;
}

const PER_RING = 9;
const RINGS = 12;
/** Distance between rings, as a share of the tunnel's radius. */
const GAP = 0.86;

/**
 * A tunnel lined with photographs. Scrolling flies down it, oldest first,
 * and the date in the corner counts forward until it reaches today, where
 * the tunnel runs out. `children` floats in the middle of it.
 */
const PhotoTunnel = ({
  photos,
  children,
  onSkip,
}: {
  /** Newest first, the order they are listed in. */
  photos: Photo[];
  children: ReactNode;
  onSkip: () => void;
}) => {
  const bandRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const band = bandRef.current;
    const stage = stageRef.current;
    if (!band || !stage) return undefined;
    const rings = [...stage.querySelectorAll<HTMLElement>('[data-ring]')];
    const oldest = [...photos].reverse();

    let radius = 0;
    let shown = 0;
    let roll = 0;
    let previous = 0;

    const measure = () => {
      radius = Math.max(stage.clientWidth, stage.clientHeight) * 0.5;
      stage.style.setProperty('--radius', `${radius}px`);
    };
    const shape = new ResizeObserver(measure);
    shape.observe(stage);
    measure();

    const stop = whileSeen(band, (dt) => {
      const length = band.offsetHeight - window.innerHeight;
      const progress = clamp(-band.getBoundingClientRect().top / length);
      shown += (progress - shown) * ease(dt, 0.12);
      const rush = Math.abs(shown - previous) / Math.max(dt, 0.001);
      previous = shown;
      roll += dt * (0.05 + Math.min(rush * 1.6, 1.6));

      const travel = shown * (RINGS + 0.7) * GAP * radius;
      rings.forEach((ring, index) => {
        const z = travel - index * GAP * radius;
        const near = 820;
        const turn = roll * (index % 2 === 0 ? 1 : -0.8) + index * 0.4;
        ring.style.transform = `translateZ(${z}px) rotateZ(${turn}rad)`;
        ring.style.opacity = String(clamp((z + radius * 5.4) / (radius * 3.2)) * clamp((near - z) / 240));
        ring.style.visibility = z > near ? 'hidden' : 'visible';
      });

      if (titleRef.current) {
        const gone = smooth(clamp((shown - 0.86) / 0.14));
        titleRef.current.style.transform = `scale(${1 + shown * 0.25 + gone * 1.4})`;
        titleRef.current.style.opacity = String(1 - gone);
      }
      if (dateRef.current) {
        const at = Math.min(Math.floor(shown * oldest.length), oldest.length - 1);
        const date = shown > 0.985 ? 'Today' : oldest[at].date;
        if (dateRef.current.textContent !== date) dateRef.current.textContent = date;
      }
    });
    return () => {
      stop();
      shape.disconnect();
    };
  }, [photos]);

  return (
    <section ref={bandRef} data-theme="dark" data-band="" className="section h-[340svh]">
      <div ref={stageRef} className="sticky top-0 h-[100svh] overflow-hidden [perspective:900px]">
        <div aria-hidden="true" className="absolute left-1/2 top-1/2 [transform-style:preserve-3d]">
          {Array.from({ length: RINGS }, (_, ring) => (
            <div key={ring} data-ring="" className="absolute [transform-style:preserve-3d] will-change-transform">
              {Array.from({ length: PER_RING }, (__, slot) => {
                // Oldest first, round again once they run out.
                const photo = photos[photos.length - 1 - ((ring * PER_RING + slot) % photos.length)];
                return <Panel key={slot} photo={photo} angle={(slot / PER_RING) * 360} />;
              })}
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,rgba(17,17,20,0.94)_12%,rgba(17,17,20,0.55)_45%,transparent_78%)]" />
        {/* Certificates are mostly white; the header and the date are too. */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(17,17,20),rgba(17,17,20,0.72)_9%,transparent_26%,transparent_68%,rgba(17,17,20,0.88)_90%,rgb(17,17,20))]" />
        <div ref={titleRef} className="absolute inset-0 grid place-items-center px-6 text-center will-change-transform">
          {children}
        </div>

        <div className="absolute inset-x-0 bottom-0 mx-auto flex max-w-shell items-end justify-between px-5 pb-8 sm:px-8 lg:px-12">
          <button type="button" onClick={onSkip} className="btn">
            Skip to the list
          </button>
          <span ref={dateRef} className="display tabular text-[clamp(1.75rem,5vw,4rem)]" />
        </div>
      </div>
    </section>
  );
};

const Panel = ({ photo, angle }: { photo: Photo; angle: number }) => (
  <img
    src={smallCopy(photo.image)}
    alt=""
    draggable={false}
    onError={fullSize(photo.image)}
    className="absolute max-w-none rounded-2xl bg-white object-cover brightness-[0.84]"
    style={{
      width: 'calc(var(--radius) * 0.68)',
      height: 'calc(var(--radius) * 0.62)',
      left: 'calc(var(--radius) * -0.34)',
      top: 'calc(var(--radius) * -0.31)',
      transform: `rotateZ(${angle}deg) translateY(calc(var(--radius) * -1)) rotateX(-64deg)`,
    }}
  />
);

export default PhotoTunnel;
