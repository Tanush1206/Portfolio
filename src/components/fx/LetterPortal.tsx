import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp, ease, smooth, whileSeen } from './whileSeen';

/**
 * A word cut out of a dark wall, with something moving behind it. Scrolling
 * flies you through the stroke of its last letter and out the other side.
 *
 * The wall is an SVG mask. The zoom is exponential, so it feels like one
 * steady push rather than a slow start and a rush.
 */
const LetterPortal = ({ word, lines }: { word: string; lines: string[] }) => {
  const bandRef = useRef<HTMLElement>(null);
  const zoomRef = useRef<SVGGElement>(null);
  const textRef = useRef<SVGTextElement>(null);
  const wallRef = useRef<SVGSVGElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    const zoom = zoomRef.current;
    const text = textRef.current;
    const wall = wallRef.current;
    const rows = linesRef.current;
    if (reduced || !band || !zoom || !text || !wall || !rows) return undefined;

    /** The middle of the last letter's upright stroke, and how far to zoom. */
    const door = { x: 0, y: 0, most: 1 };
    const measure = () => {
      // The fonts can come in after the visitor has left the page.
      if (!text.isConnected) return;
      const width = window.innerWidth;
      const height = window.innerHeight;
      text.style.fontSize = '100px';
      const size = Math.min((width * 88) / text.getComputedTextLength(), height * 0.8);
      text.setAttribute('x', String(width / 2));
      text.setAttribute('y', String(height / 2 + size * 0.36));
      text.style.fontSize = `${size}px`;

      const last = text.getExtentOfChar(word.length - 1);
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      if (!pen) return;
      // Draw the letter and read the first run of ink across its upper part.
      pen.canvas.width = 400;
      pen.canvas.height = 400;
      pen.font = `600 400px ${getComputedStyle(text).fontFamily}`;
      pen.fillText(word.slice(-1), 0, 340);
      const { data } = pen.getImageData(0, 130, 400, 1);
      let from = 0;
      while (from < 399 && data[from * 4 + 3] < 128) from += 1;
      let to = from;
      while (to < 399 && data[to * 4 + 3] >= 128) to += 1;
      const stroke = ((to - from) / 400) * size;
      door.x = last.x + (((from + to) / 2) / 400) * size;
      door.y = height / 2;
      door.most = (width / Math.max(stroke, 1)) * 1.25;
    };
    const shape = new ResizeObserver(measure);
    shape.observe(band);
    void document.fonts?.ready.then(measure);
    measure();

    let shown = 0;
    let drift = 0;
    const stop = whileSeen(band, (dt) => {
      const progress = clamp(-band.getBoundingClientRect().top / (band.offsetHeight - window.innerHeight));
      shown += (progress - shown) * ease(dt, 0.09);
      const push = clamp((shown - 0.06) / 0.8);
      const scale = door.most ** (push * push * (2 - push));
      // The doorway slides to the middle of the screen early on.
      const centre = smooth(clamp(push * 2.2));
      const x = door.x + (window.innerWidth / 2 - door.x) * centre;
      zoom.setAttribute('transform', `translate(${x} ${door.y}) scale(${scale}) translate(${-door.x} ${-door.y})`);
      wall.style.visibility = push >= 1 ? 'hidden' : 'visible';

      drift += dt * 38;
      [...rows.children].forEach((row, index) => {
        const half = row.scrollWidth / 2;
        const at = (drift * (1 + (index % 3) * 0.35)) % half;
        (row as HTMLElement).style.transform = `translate3d(${index % 2 === 0 ? -at : at - half}px, 0, 0)`;
      });

      const theme = scale > 14 ? 'light' : 'dark';
      if (band.dataset.theme !== theme) {
        band.dataset.theme = theme;
        window.dispatchEvent(new Event('bandchange'));
      }
    });
    return () => {
      stop();
      shape.disconnect();
    };
  }, [reduced, word]);

  if (reduced) return null;

  return (
    <section ref={bandRef} data-theme="dark" data-band="" aria-hidden="true" className="relative h-[280svh] bg-[#f6f6f6]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div ref={linesRef} className="absolute inset-0 flex flex-col justify-center gap-[1.5svh] text-[#111114]">
          {lines.map((line) => (
            <p key={line} className="display w-max whitespace-nowrap text-[clamp(2.5rem,11.5svh,8rem)] will-change-transform">
              {Array.from({ length: 8 }, (_, copy) => (
                <span key={copy} className="mr-[0.5em]">
                  {line}
                </span>
              ))}
            </p>
          ))}
        </div>
        <svg ref={wallRef} className="absolute inset-0 h-full w-full">
          <defs>
            <mask id="letter-portal" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="#fff" />
              <g ref={zoomRef}>
                <text ref={textRef} textAnchor="middle" fill="#000" style={{ fontWeight: 600, letterSpacing: '-0.04em' }}>
                  {word}
                </text>
              </g>
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="#111114" mask="url(#letter-portal)" />
        </svg>
      </div>
    </section>
  );
};

export default LetterPortal;
