import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp, ease, whileSeen } from './whileSeen';

export interface Disc {
  /** Runs round the rim, and is what a screen reader calls it. */
  label: string;
  value: string;
  /** Share of the text's width, and where it comes to rest, wide and narrow. */
  wide: { size: number; x: number; y: number };
  narrow: { size: number; x: number; y: number };
  solid?: boolean;
  face?: ReactNode;
}

interface Ball {
  node: HTMLElement;
  ring: Element | null;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How far it has rolled, which is what turns the rim. */
  spin: number;
  home: { x: number; y: number } | null;
  wait: number;
}

const RIM = 84;

/**
 * A paragraph that keeps itself set around whatever is lying on it. Every
 * disc can be picked up and thrown, and the lines close up behind it and
 * open in front, the way water would.
 */
const FlowText = ({ text, discs, className = '' }: { text: string; discs: Disc[]; className?: string }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const words = [...host.querySelectorAll<HTMLElement>('[data-word]')];
    const nodes = [...host.querySelectorAll<HTMLElement>('[data-disc]')];
    const balls: Ball[] = nodes.map((node, index) => ({
      node,
      ring: node.querySelector('[data-ring]'),
      r: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      home: { x: 0, y: 0 },
      wait: index * 0.16,
    }));
    const now = words.map(() => ({ x: -1, y: -1 }));
    const goal = words.map(() => ({ x: 0, y: 0 }));
    let widths: number[] = [];
    let [width, height, line, space] = [0, 0, 0, 0];
    let arrived = reduced;

    /** Sets the words round the discs where they are, and says how tall it got. */
    const set = (at: { x: number; y: number; r: number }[]) => {
      let [row, index] = [0, 0];
      while (index < words.length && row < 200) {
        const [top, bottom] = [(row + 0.18) * line, (row + 0.86) * line];
        const taken = at
          .map(({ x, y, r }) => {
            const reach = r + line * 0.32;
            const off = y < top ? top - y : y > bottom ? y - bottom : 0;
            if (off >= reach) return null;
            const half = Math.sqrt(reach * reach - off * off);
            return [x - half, x + half];
          })
          .filter((span): span is number[] => span !== null)
          .sort((a, b) => a[0] - b[0]);
        let from = 0;
        for (const [left, right] of [...taken, [width, width]]) {
          // A gap too narrow for a couple of words is left as air.
          if (left - from > line * 2.6 || (from === 0 && left === width)) {
            let x = from;
            while (index < words.length && (x + widths[index] <= left || (x === from && widths[index] > left - from && from === 0 && left === width))) {
              goal[index].x = x;
              goal[index].y = row * line;
              x += widths[index] + space;
              index += 1;
            }
          }
          from = Math.max(from, right);
        }
        row += 1;
      }
      return row * line;
    };

    const measure = () => {
      width = host.clientWidth;
      const style = getComputedStyle(host);
      line = parseFloat(style.lineHeight);
      space = parseFloat(style.fontSize) * 0.25;
      widths = words.map((word) => word.getBoundingClientRect().width);
      const wide = width >= 700;
      balls.forEach((ball, index) => {
        ball.r = (discs[index][wide ? 'wide' : 'narrow'].size * width) / 2;
        ball.node.style.width = `${ball.r * 2}px`;
        ball.node.style.height = `${ball.r * 2}px`;
      });
      // Tall enough for wherever they might be thrown: tried, not guessed.
      height = set([]) + balls.reduce((sum, { r }) => sum + (4 * r * r) / width, 0);
      let tallest = height;
      for (let n = 0; n < 40; n += 1) {
        const thrown = balls.map(({ r }, k) => {
          const [a, b] = [Math.sin(n * 12.9 + k * 78.2) * 43758.5, Math.sin(n * 39.3 + k * 11.1) * 24634.6];
          return { r, x: r + (a - Math.floor(a)) * (width - r * 2), y: r + (b - Math.floor(b)) * (height - r * 2) };
        });
        tallest = Math.max(tallest, set(thrown));
      }
      height = tallest;
      host.style.height = `${height}px`;
      balls.forEach((ball, index) => {
        const { x, y } = discs[index][wide ? 'wide' : 'narrow'];
        const rest = { x: clamp(x * width, ball.r, width - ball.r), y: clamp(y * height, ball.r, height - ball.r) };
        if (arrived) Object.assign(ball, rest, { vx: 0, vy: 0, home: null });
        else Object.assign(ball, { x: -ball.r * 1.6 - index * 60, y: rest.y, home: rest });
      });
      show();
    };

    let held: { ball: Ball; dx: number; dy: number; x: number; y: number; moved: number } | null = null;

    const move = (dt: number) => {
      let busy = held !== null;
      balls.forEach((ball) => {
        const [wasX, wasY] = [ball.x, ball.y];
        if (held?.ball === ball) {
          const x = clamp(held.x - held.dx, ball.r, width - ball.r);
          const y = clamp(held.y - held.dy, ball.r, height - ball.r);
          ball.vx += ((x - ball.x) / Math.max(dt, 0.004) - ball.vx) * ease(dt, 0.04);
          ball.vy += ((y - ball.y) / Math.max(dt, 0.004) - ball.vy) * ease(dt, 0.04);
          [ball.x, ball.y] = [x, y];
        } else if (ball.home) {
          ball.wait -= dt;
          if (ball.wait < 0) {
            ball.vx += ((ball.home.x - ball.x) * 11 - ball.vx * 5.2) * dt;
            ball.vy += ((ball.home.y - ball.y) * 11 - ball.vy * 5.2) * dt;
          }
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (Math.abs(ball.home.x - ball.x) < 0.5 && Math.abs(ball.vx) < 4) ball.home = null;
          busy = true;
        } else {
          const drag = Math.exp(-dt * 1.5);
          ball.vx *= drag;
          ball.vy *= drag;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.x < ball.r || ball.x > width - ball.r) ball.vx *= -0.7;
          if (ball.y < ball.r || ball.y > height - ball.r) ball.vy *= -0.7;
          ball.x = clamp(ball.x, ball.r, width - ball.r);
          ball.y = clamp(ball.y, ball.r, height - ball.r);
          if (Math.hypot(ball.vx, ball.vy) < 5) [ball.vx, ball.vy] = [0, 0];
          else busy = true;
        }
        const far = Math.hypot(ball.x - wasX, ball.y - wasY);
        ball.spin += (far / Math.max(ball.r, 1)) * (ball.x < wasX ? -1 : 1);
      });
      // Discs knock each other aside rather than overlap.
      balls.forEach((a, i) =>
        balls.slice(i + 1).forEach((b) => {
          if (a.home || b.home) return;
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const far = Math.hypot(dx, dy) || 1;
          const deep = a.r + b.r + 6 - far;
          if (deep <= 0) return;
          const [nx, ny] = [dx / far, dy / far];
          const [ma, mb] = [held?.ball === a ? 1e9 : a.r ** 2, held?.ball === b ? 1e9 : b.r ** 2];
          a.x -= (nx * deep * mb) / (ma + mb);
          a.y -= (ny * deep * mb) / (ma + mb);
          b.x += (nx * deep * ma) / (ma + mb);
          b.y += (ny * deep * ma) / (ma + mb);
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing < 0) {
            const push = (-1.75 * closing) / (1 / ma + 1 / mb);
            a.vx -= (nx * push) / ma;
            a.vy -= (ny * push) / ma;
            b.vx += (nx * push) / mb;
            b.vy += (ny * push) / mb;
          }
          busy = true;
        }),
      );
      return busy;
    };

    /** Puts everything where it now belongs, touching only what has moved. */
    const show = () => {
      set(balls);
      words.forEach((word, index) => {
        const [at, to] = [now[index], goal[index]];
        if (Math.abs(at.x - to.x) < 0.05 && at.y === to.y) return;
        Object.assign(at, to);
        word.style.transform = `translate3d(${to.x}px, ${to.y}px, 0)`;
      });
      balls.forEach(({ node, ring, x, y, r, spin }) => {
        node.style.transform = `translate3d(${x - r}px, ${y - r}px, 0)`;
        ring?.setAttribute('transform', `rotate(${(spin * 180) / Math.PI} 100 100)`);
      });
    };

    let ready = false;
    let gone = false;
    let stop = () => undefined as void;
    const shape = new ResizeObserver(() => {
      if (!ready || host.clientWidth === width) return;
      measure();
    });

    // Widths are only right once the typeface is in.
    document.fonts.ready.then(() => {
      if (gone) return;
      host.dataset.live = '';
      measure();
      ready = true;
      shape.observe(host);
      stop = whileSeen(host, (dt) => {
        if (!arrived) {
          if (host.getBoundingClientRect().top > window.innerHeight * 0.62) return;
          arrived = true;
        }
        if (move(dt)) show();
      });
    });

    const place = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onDown = (event: PointerEvent) => {
      const ball = balls.find(({ node }) => node.contains(event.target as Node));
      if (!ball || event.button !== 0) return;
      const at = place(event);
      ball.home = null;
      held = { ball, dx: at.x - ball.x, dy: at.y - ball.y, ...at, moved: 0 };
      ball.node.style.zIndex = '2';
    };
    const onMove = (event: PointerEvent) => {
      if (!held) return;
      const at = place(event);
      held.moved += Math.abs(at.x - held.x) + Math.abs(at.y - held.y);
      held.x = at.x;
      held.y = at.y;
    };
    const onUp = () => {
      if (!held) return;
      const { ball, dx, dy, moved } = held;
      held = null;
      ball.node.style.zIndex = '';
      if (reduced) [ball.vx, ball.vy] = [0, 0];
      else if (moved < 5) {
        // Only tapped: it is flicked away from the finger.
        const far = Math.hypot(dx, dy) || 1;
        ball.vx = (-dx / far) * 1100;
        ball.vy = (-dy / far) * 1100;
      }
    };
    host.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      gone = true;
      stop();
      shape.disconnect();
      host.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    // The discs are described once, by whoever writes the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, text]);

  return (
    <>
      <p className="sr-only">{text}</p>
      <dl className="sr-only">
        {discs.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div ref={hostRef} aria-hidden="true" className={`flow relative ${className}`}>
        {text.split(' ').map((word, index) => (
          <span key={index}>
            <span data-word="" className="inline-block whitespace-nowrap">
              {word}
            </span>{' '}
          </span>
        ))}
        {discs.map(({ label, value, solid, face }) => (
          <div
            key={label}
            data-disc=""
            data-mouse-content="Drag or throw"
            className={`absolute left-0 top-0 grid cursor-grab touch-pan-y select-none place-items-center rounded-full active:cursor-grabbing ${
              solid ? 'bg-fg text-bg' : 'border border-fg/25 bg-white text-fg'
            }`}
          >
            <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
              <g data-ring="">
                <path id={`rim-${label}`} fill="none" d={`M100 ${100 - RIM}a${RIM} ${RIM} 0 1 1-.01 0`} />
                <text className="font-mono-accent" fontSize="11" fill="currentColor">
                  <textPath href={`#rim-${label}`} textLength={RIM * 2 * Math.PI - 4}>
                    {`${label.toUpperCase()} · `.repeat(Math.max(Math.round(58 / (label.length + 3)), 1))}
                  </textPath>
                </text>
              </g>
            </svg>
            <div className="relative px-[18%] text-center text-[0.52em] font-medium leading-tight">{face ?? value}</div>
          </div>
        ))}
      </div>
    </>
  );
};

/** The time where somebody is, given only their `GMT+5:30`. */
export const Clock = ({ zone }: { zone: string }) => {
  const faceRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const face = faceRef.current;
    if (!face) return undefined;
    const [, sign, hours, minutes = '0'] = /([+-])(\d+):?(\d+)?/.exec(zone) ?? [null, '+', '0'];
    const ahead = (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60;
    const [hour, minute, second] = [...face.querySelectorAll('[data-hand]')];
    const words = face.querySelector('text');
    return whileSeen(face, () => {
      const seconds = (Date.now() / 1000 + ahead) % 86400;
      // The second hand jumps and quivers, as a cheap one does.
      const part = seconds % 1;
      const tick = Math.floor(seconds) + 1 - Math.exp(-part * 16) * Math.cos(part * 38);
      hour.setAttribute('transform', `rotate(${seconds / 120} 100 100)`);
      minute.setAttribute('transform', `rotate(${seconds / 10} 100 100)`);
      second.setAttribute('transform', `rotate(${tick * 6} 100 100)`);
      const digits = [seconds / 3600, (seconds / 60) % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
      if (words && words.textContent !== digits) words.textContent = digits;
    });
  }, [zone]);

  return (
    <svg ref={faceRef} viewBox="30 30 140 140" className="absolute -inset-x-[0%] left-1/2 top-1/2 w-[132%] -translate-x-1/2 -translate-y-1/2">
      {Array.from({ length: 12 }, (_, n) => (
        <line key={n} x1="100" y1="38" x2="100" y2={n % 3 === 0 ? 47 : 42} stroke="currentColor" strokeWidth={n % 3 === 0 ? 2.4 : 1.4} transform={`rotate(${n * 30} 100 100)`} />
      ))}
      <text x="100" y="135" textAnchor="middle" fill="currentColor" fontSize="13" className="font-mono-accent" />
      <line data-hand="" x1="100" y1="106" x2="100" y2="70" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <line data-hand="" x1="100" y1="108" x2="100" y2="52" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <line data-hand="" x1="100" y1="116" x2="100" y2="46" stroke="rgb(var(--accent))" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="100" cy="100" r="3.6" fill="rgb(var(--accent))" />
    </svg>
  );
};

export default FlowText;
