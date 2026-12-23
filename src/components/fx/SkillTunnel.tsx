import { useEffect, useRef } from 'react';
import { proof, stack } from '../../data/stack';
import { Kicker, Shell } from '../ui';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';
import { clamp, ease, whileSeen } from './whileSeen';

const PER_RING = 7;
const RINGS = 9;
/** Distance between rings, and how close one gets before it is behind you. */
const GAP = 520;
const NEAR = 1050;
const DEPTH = RINGS * GAP;
/** Pixels a second when nobody is doing anything. */
const DRIFT = 330;
/** How many times faster it goes flat out. */
const WARP = 9;
const STREAKS = 220;
/** Scroll, in screens, that the tunnel stays up for. */
const STAY = 1.6;

const CARDS = Array.from({ length: PER_RING * RINGS }, (_, index) => ({ ...stack[index % stack.length], key: index }));

/** The road the tunnel follows. It never runs straight for long. */
const bend = (s: number) => [
  Math.sin(s * 0.00062) * 620 + Math.sin(s * 0.00023 + 2) * 900,
  Math.sin(s * 0.00047 + 1) * 380 + Math.sin(s * 0.00019) * 420,
];

/** Out from the middle of the screen: angle, distance, depth and colour. */
const makeStreak = () => ({
  angle: Math.random() * Math.PI * 2,
  wide: 0.25 + Math.random() * 1.1,
  z: Math.random(),
  colour: ['#ffffff', '#ffffff', '#9fd0ff', '#ffd98a', '#ff9d86', '#9dffd9'][Math.floor(Math.random() * 6)],
});

/**
 * Flying through every skill. The tunnel winds, and the pointer steers.
 * Scrolling pushes you along it, and holding the button down goes to warp:
 * the walls stretch, the stars smear and the title comes apart. Letting go
 * drops back to a drift. A quick click knocks the cards about instead.
 *
 * With reduced motion the same cards are a plain grid.
 */
const SkillTunnel = () => {
  const bandRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const band = bandRef.current;
    const stage = stageRef.current;
    const stars = starsRef.current;
    const title = titleRef.current;
    const pen = stars?.getContext('2d');
    if (reduced || !band || !stage || !stars || !title || !pen) return undefined;

    const cards = [...stage.querySelectorAll<HTMLElement>('[data-card]')].map((node) => ({
      node,
      face: node.firstElementChild as HTMLElement,
      way: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5],
      off: [0, 0, 0],
      speed: [0, 0, 0],
      at: [0, 0],
    }));
    const letters = [...title.querySelectorAll<HTMLElement>('[data-letter]')];
    const streaks = Array.from({ length: STREAKS }, makeStreak);

    const pointer = { x: 0, y: 0, inside: false };
    const steer = { x: 0, y: 0 };
    const press = { on: false, since: 0, moved: 0, lastX: 0, held: false };
    let travel = 0;
    let warp = 0;
    let push = 0;
    let twist = 0;
    let twisting = 0;
    let scrolled = window.scrollY;
    let clock = 0;
    let width = 0;
    let height = 0;
    let cardWidth = 0;
    const measure = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      cardWidth = cards[0].node.offsetWidth;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      stars.width = Math.round(width * ratio);
      stars.height = Math.round(height * ratio);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const frame = (dt: number) => {
      clock += dt;
      // Scrolling is thrust: forwards going down, backwards going up.
      const moved = window.scrollY - scrolled;
      scrolled = window.scrollY;
      push += (moved * 2.2) / Math.max(dt, 0.008) * ease(dt, 0.12);
      push *= 1 - ease(dt, 0.22);
      push = clamp(push, -5200, 5200);
      press.held = press.on && press.moved < 30 && clock - press.since > 0.16;
      const wanted = press.held ? 1 : clamp((Math.abs(push) - 900) / 6000);
      warp += (wanted - warp) * ease(dt, wanted > warp ? 0.5 : 0.75);
      travel += (DRIFT * (1 + (press.held || warp > 0.02 ? warp * WARP * (press.held ? 1 : 0.35) : 0)) + push) * dt;

      steer.x += (pointer.x - steer.x) * ease(dt, 0.3);
      steer.y += (pointer.y - steer.y) * ease(dt, 0.3);
      if (!press.on) twisting *= 1 - ease(dt, 0.8);
      twist += twisting * dt;

      const here = bend(travel);
      const ahead = bend(travel + 40);
      const slope = [(ahead[0] - here[0]) / 40, (ahead[1] - here[1]) / 40];
      const radius = Math.max(Math.min(width, height) * 0.5, cardWidth * 1.75);
      const wide = Math.min(width / height, 1.5);

      // Closer lens at speed: the far end rushes in and the edges stretch.
      const lens = 1500 - warp * 860;
      stage.style.perspective = `${lens}px`;
      const shake = warp * warp * 7;
      const world = stage.firstElementChild as HTMLElement;
      world.style.transform =
        `translate(${(Math.random() - 0.5) * shake}px, ${(Math.random() - 0.5) * shake}px) ` +
        `rotateZ(${slope[0] * 9 + twist * 57}deg) rotateY(${steer.x * 11}deg) rotateX(${-steer.y * 8}deg)`;

      cards.forEach((card, index) => {
        const ring = Math.floor(index / PER_RING);
        const run = ((((ring * GAP + travel) % DEPTH) + DEPTH) % DEPTH) - DEPTH;
        const z = run + NEAR;
        const away = NEAR - z;
        // Where the road is at that distance, seen from where you are on it.
        const there = bend(travel + away);
        const dx = there[0] - here[0] - slope[0] * away + steer.x * (away / 1000) ** 2 * 26;
        const dy = there[1] - here[1] - slope[1] * away + steer.y * (away / 1000) ** 2 * 18;
        const angle = ((index % PER_RING) / PER_RING) * Math.PI * 2 + ring * 0.52 + (ring % 2 ? 1 : -1) * (clock * 0.09 + warp * 0.5);
        const x = Math.cos(angle) * radius * wide;
        const y = Math.sin(angle) * radius;

        const { off, speed } = card;
        for (let axis = 0; axis < 3; axis += 1) {
          speed[axis] += (-off[axis] * 30 - speed[axis] * 6) * dt;
          off[axis] += speed[axis] * dt;
        }
        const depth = lens / Math.max(lens - z, 160);
        card.at = [(x + dx + off[0]) * depth, (y + dy + off[1]) * depth];

        const facing = Math.hypot(x, y, radius * 0.9);
        const shown = clamp((DEPTH - away) / 420) * clamp(away / 260);
        card.node.style.transform =
          `translate(-50%, -50%) translate3d(${x + dx + off[0]}px, ${y + dy + off[1]}px, ${z + off[2]}px) ` +
          `rotateY(${Math.atan2(-x, radius * 0.9) * (1 + warp * 0.35) + off[0] * 0.004}rad) rotateX(${Math.asin(y / facing) * (1 + warp * 0.35) - off[1] * 0.004}rad) ` +
          `rotateZ(${off[2] * 0.004}rad) scale(${1.05 + warp * 0.25}, 1.05)`;
        card.node.style.opacity = String(shown);
        card.node.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
        card.face.style.opacity = String(clamp(0.12 + (DEPTH - away) / 2600 + warp * 0.3));
      });

      // Stars, as lines from where each was to where it is.
      pen.clearRect(0, 0, width, height);
      pen.lineCap = 'round';
      const rush = (0.1 + warp * 2.6 + Math.abs(push) / 9000) * dt;
      const far = Math.hypot(width, height) * 0.55;
      const middle = [width / 2 - slope[0] * 260 - steer.x * 90, height / 2 - slope[1] * 260 - steer.y * 60];
      streaks.forEach((streak) => {
        streak.z -= rush;
        if (streak.z <= 0.03) Object.assign(streak, makeStreak(), { z: 1 });
        const from = (0.06 / (streak.z + 0.06 + warp * 0.24)) * far * streak.wide;
        const to = (0.06 / (streak.z + 0.06)) * far * streak.wide;
        const c = Math.cos(streak.angle);
        const s = Math.sin(streak.angle);
        pen.globalAlpha = clamp((1 - streak.z) * (0.35 + warp * 0.65));
        pen.strokeStyle = warp > 0.08 ? streak.colour : '#ffffff';
        pen.lineWidth = 0.8 + (1 - streak.z) * (1 + warp * 2.4);
        pen.beginPath();
        pen.moveTo(middle[0] + c * from, middle[1] + s * from);
        pen.lineTo(middle[0] + c * (to + 1), middle[1] + s * (to + 1));
        pen.stroke();
      });

      const spread = warp * warp;
      letters.forEach((letter, index) => {
        const side = index - (letters.length - 1) / 2;
        letter.style.transform = `translate3d(${side * spread * width * 0.09}px, ${Math.sin(index * 2.4) * spread * 90}px, 0) scale(${1 + spread * 1.6}) rotate(${Math.sin(index * 1.7) * spread * 30}deg)`;
      });
      title.style.opacity = String(1 - clamp(spread * 1.7));
    };

    const place = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return [event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2];
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      Object.assign(press, { on: true, since: clock, moved: 0, lastX: event.clientX });
      if (event.pointerType === 'mouse') stage.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const [x, y] = place(event);
      pointer.x = clamp((x / width) * 2, -1, 1);
      pointer.y = clamp((y / height) * 2, -1, 1);
      if (!press.on || press.held) return;
      const by = event.clientX - press.lastX;
      press.lastX = event.clientX;
      press.moved += Math.abs(by);
      if (press.moved >= 30) twisting = clamp(twisting * 0.7 + by * 0.012, -3, 3);
    };
    const onUp = (event: PointerEvent) => {
      if (!press.on) return;
      const quick = clock - press.since < 0.22 && press.moved < 6;
      press.on = false;
      if (event.type !== 'pointerup' || !quick) return;
      const [x, y] = place(event);
      cards.forEach(({ at, speed, way }) => {
        const dx = at[0] - x;
        const dy = at[1] - y;
        const distance = Math.hypot(dx, dy) || 1;
        const force = 2900 * Math.exp(-distance / 620);
        speed[0] += (dx / distance) * force + way[0] * 500;
        speed[1] += (dy / distance) * force + way[1] * 500;
        speed[2] += force * 0.5 + way[2] * 1300;
      });
    };
    const onLeave = () => Object.assign(pointer, { x: 0, y: 0 });
    // A long press is ours here, not a context menu.
    const onMenu = (event: Event) => {
      if (press.on) event.preventDefault();
    };

    const shape = new ResizeObserver(measure);
    shape.observe(stage);
    measure();
    const stop = whileSeen(band, frame);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('contextmenu', onMenu);
    return () => {
      stop();
      shape.disconnect();
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('contextmenu', onMenu);
    };
  }, [reduced]);

  const face = ({ name, kind, logo, ink, page }: (typeof stack)[number]) => (
    <>
      {logo ? (
        <img src={`/stack/${logo}.svg`} alt="" draggable={false} className="h-[46%] w-auto max-w-[70%] self-start object-contain object-left" />
      ) : (
        <span className="grid h-[46%] place-items-center self-start rounded-xl px-3 text-[clamp(0.8rem,1.2vw,1.15rem)] font-bold" style={{ color: ink, backgroundColor: page }}>
          {name}
        </span>
      )}
      <span>
        <span className="block truncate text-[clamp(0.75rem,1.1vw,1.05rem)] font-semibold leading-tight">{name}</span>
        <span className="mt-0.5 block truncate font-mono-accent text-[clamp(0.5rem,0.65vw,0.62rem)] uppercase tracking-[0.08em] text-muted">{kind}</span>
      </span>
    </>
  );

  if (reduced) {
    return (
      <Shell className="py-24">
        <h2 className="display border-t border-line pt-8 text-[clamp(2.5rem,7vw,5rem)]">Skills I know</h2>
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {stack.map((skill) => (
            <li key={skill.name} data-theme="light" className="flex aspect-[5/4] flex-col justify-between rounded-2xl bg-bg p-4 text-fg">
              {face(skill)}
            </li>
          ))}
        </ul>
      </Shell>
    );
  }

  return (
    <div ref={bandRef} className="relative" style={{ height: `${100 + STAY * 100}svh` }}>
      <ul className="sr-only">
        {stack.map((skill) => (
          <li key={skill.name}>{[skill.name, skill.kind, proof(skill)].filter(Boolean).join('. ')}</li>
        ))}
      </ul>

      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={starsRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        <div
          ref={stageRef}
          data-mouse-content="Hold for warp"
          className="absolute inset-0 cursor-pointer touch-pan-y select-none overflow-hidden [-webkit-touch-callout:none] [mask-image:linear-gradient(transparent,#000_12%_90%,transparent)]"
        >
          <div className="absolute inset-0 [transform-style:preserve-3d]">
            {CARDS.map(({ key, ...skill }) => (
              <div
                key={key}
                data-card=""
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 aspect-[5/4] w-[clamp(7.5rem,13vw,13rem)] rounded-2xl bg-[#111114] will-change-transform"
              >
                <div data-theme="light" className="flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-bg p-3 text-fg sm:p-4">
                  {face(skill)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <h2
          ref={titleRef}
          aria-label="Skills I know"
          className="display pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(3rem,10vw,9.5rem)] text-white mix-blend-difference"
        >
          {[...'Skills I know'].map((letter, index) => (
            <span key={index} aria-hidden="true" data-letter="" className="inline-block whitespace-pre will-change-transform">
              {letter}
            </span>
          ))}
        </h2>

        <Shell className="pointer-events-none absolute inset-x-0 bottom-6">
          <div className="flex items-baseline justify-between gap-4">
            <Kicker>
              <span className="tabular mr-3 opacity-60">02</span>
              {stack.length} skills
            </Kicker>
            <Kicker>Press and hold for warp</Kicker>
          </div>
        </Shell>
      </div>
    </div>
  );
};

export default SkillTunnel;
