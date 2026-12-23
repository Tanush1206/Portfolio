import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp, ease, whileSeen } from './whileSeen';

/**
 * A paragraph that starts as a faint draft and is inked in word by word as
 * it is scrolled past, with a draughtsman's cross-hair on the word being
 * worked on.
 */
const DraftText = ({ text, className = '' }: { text: string; className?: string }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const acrossRef = useRef<HTMLSpanElement>(null);
  const downRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    const [across, down, note] = [acrossRef.current, downRef.current, noteRef.current];
    if (reduced || !host || !across || !down || !note) return undefined;
    const words = [...host.querySelectorAll<HTMLElement>('[data-ink]')];
    const inked = words.map(() => -1);
    const pen = { x: 0, y: 0 };
    let shown = 0;

    const stop = whileSeen(host, (dt) => {
      const box = host.getBoundingClientRect();
      const screen = window.innerHeight;
      // From when its top is well in, to when its end is comfortably read.
      const travel = Math.max(box.height - screen * 0.1, screen * 0.28);
      const progress = clamp((screen * 0.72 - box.top) / travel);
      shown += (progress - shown) * ease(dt, 0.12);
      const front = shown * (words.length + 1);
      const at = words[Math.min(Math.floor(front), words.length - 1)];
      const spot = { x: at.offsetLeft + at.offsetWidth * (front % 1), y: at.offsetTop + at.offsetHeight / 2 };

      words.forEach((word, index) => {
        const amount = Math.round(clamp(front - index) * 100);
        if (amount === inked[index]) return;
        inked[index] = amount;
        word.style.backgroundPositionX = `${100 - amount}%`;
      });
      pen.x += (spot.x - pen.x) * ease(dt, 0.06);
      pen.y += (spot.y - pen.y) * ease(dt, 0.06);
      const busy = clamp(shown * 30) * clamp((0.995 - shown) * 30);
      across.style.transform = `translate3d(0, ${pen.y}px, 0)`;
      down.style.transform = `translate3d(${pen.x}px, 0, 0)`;
      note.style.transform = `translate3d(${pen.x}px, 0, 0)`;
      [across, down, note].forEach((node) => (node.style.opacity = String(busy)));
      const label = `x ${String(Math.round(pen.x)).padStart(4, '0')}  y ${String(Math.round(pen.y)).padStart(4, '0')}`;
      if (note.dataset.label !== label) note.dataset.label = label;
    });
    return () => {
      stop();
      words.forEach((word) => word.style.removeProperty('background-position-x'));
    };
  }, [reduced, text]);

  return (
    <div ref={hostRef} className={`relative ${className}`}>
      <p>
        {text.split(' ').map((word, index) => (
          <span key={index}>
            <span data-ink="" className={reduced ? '' : 'draft-word'}>
              {word}
            </span>{' '}
          </span>
        ))}
      </p>
      {!reduced && (
        <span aria-hidden="true" className="pointer-events-none">
          <span ref={acrossRef} className="absolute left-[-50vw] top-0 h-px w-[200vw] bg-[repeating-linear-gradient(to_right,rgb(var(--fg)/0.45)_0_6px,transparent_6px_12px)] opacity-0" />
          <span ref={downRef} className="absolute -top-16 bottom-[-4rem] left-0 w-px bg-[repeating-linear-gradient(to_bottom,rgb(var(--fg)/0.45)_0_6px,transparent_6px_12px)] opacity-0" />
          <span ref={noteRef} className="draft-note kicker absolute -top-14 left-0 whitespace-pre opacity-0" />
        </span>
      )}
    </div>
  );
};

export default DraftText;
