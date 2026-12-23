import { useEffect, useRef } from 'react';

/** Milliseconds from fold to gone. */
const FLIGHT = 2600;

/**
 * The message, leaving. A sheet folds itself into a paper plane, loops once
 * and flies off the top of the screen with a dashed trail behind it.
 * `from` is where it takes off, in viewport pixels.
 */
const PaperPlane = ({ from, onGone }: { from: { x: number; y: number }; onGone: () => void }) => {
  const pathRef = useRef<SVGPathElement>(null);
  const trailRef = useRef<SVGPathElement>(null);
  const planeRef = useRef<SVGGElement>(null);
  const sheetRef = useRef<SVGRectElement>(null);
  const gone = useRef(onGone);
  gone.current = onGone;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const { x, y } = from;
  const loop = Math.min(width, height) * 0.17;
  const turnX = x + (width - x) * 0.42;
  const turnY = Math.max(y - height * 0.22, height * 0.42);
  const route =
    `M${x} ${y} C${x + width * 0.12} ${y + 30} ${turnX - loop * 1.7} ${turnY + loop} ${turnX} ${turnY + loop * 0.9}` +
    ` S${turnX + loop * 1.5} ${turnY - loop} ${turnX} ${turnY - loop}` +
    ` S${turnX - loop * 1.3} ${turnY + loop * 0.7} ${turnX + loop * 0.5} ${turnY + loop * 0.6}` +
    ` S${width * 0.96} ${height * 0.1} ${width + 160} ${-140}`;

  useEffect(() => {
    const path = pathRef.current;
    const trail = trailRef.current;
    const plane = planeRef.current;
    const sheet = sheetRef.current;
    if (!path || !trail || !plane || !sheet) return undefined;
    const length = path.getTotalLength();
    trail.style.strokeDasharray = `${length} ${length}`;
    const began = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const share = Math.min(Math.max(now - began, 0) / FLIGHT, 1);
      const fold = Math.min(share / 0.16, 1);
      const fly = Math.max((share - 0.16) / 0.84, 0);
      const along = length * (fly * fly * (1.9 - 0.9 * fly));
      const at = path.getPointAtLength(along);
      const next = path.getPointAtLength(Math.min(along + 2, length));
      const angle = along >= length - 2 ? -45 : (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI;

      sheet.setAttribute('opacity', String(1 - fold));
      sheet.setAttribute('transform', `translate(${x} ${y}) scale(${1 - fold * 0.8} ${1 - fold * 0.95})`);
      plane.setAttribute('opacity', String(fold));
      plane.setAttribute('transform', `translate(${at.x} ${at.y}) rotate(${angle}) scale(${0.3 + fold * 0.9})`);
      trail.style.strokeDashoffset = String(length - along);
      trail.style.opacity = String(Math.min((1 - share) * 4, 0.55));
      if (share < 1) raf = requestAnimationFrame(frame);
      else gone.current();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [x, y]);

  return (
    <svg aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" viewBox={`0 0 ${width} ${height}`}>
      <defs>
        {/* A dashed line cannot also be drawn on, so a solid one unmasks it. */}
        <mask id="plane-trail" maskUnits="userSpaceOnUse" x="-200" y="-200" width={width + 400} height={height + 400}>
          <path ref={trailRef} d={route} fill="none" stroke="#fff" strokeWidth="8" />
        </mask>
      </defs>
      <path ref={pathRef} d={route} fill="none" stroke="rgb(var(--fg))" strokeWidth="1.5" strokeDasharray="3 9" strokeLinecap="round" mask="url(#plane-trail)" opacity="0.7" />
      <rect ref={sheetRef} x="-150" y="-190" width="300" height="200" rx="4" fill="#f6f6f6" />
      <g ref={planeRef} opacity="0">
        <path d="M34 0-26-22-12 0Z" fill="#fff" />
        <path d="M34 0-26 22-12 0Z" fill="#c9c9cf" />
        <path d="M34 0-12 0-17 13Z" fill="#8d8d96" />
      </g>
    </svg>
  );
};

export default PaperPlane;
