import type { Body, Constraint } from 'matter-js';

interface Piece {
  /** What the visitor sees fall. */
  node: HTMLElement;
  /** The element it was copied from, so a tap on a fallen link still works. */
  source: HTMLElement;
  /** Rest position of its centre, in stage pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
}

const centred = (piece: Piece, x: number, y: number, angle: number) =>
  `translate3d(${x - piece.width / 2}px, ${y - piece.height / 2}px, 0) rotate(${angle}rad)`;

/** One piece per visible letter, boxed to the ink rather than the line. */
const letters = (host: HTMLElement, origin: DOMRect): Piece[] => {
  const pen = document.createElement('canvas').getContext('2d');
  if (!pen) return [];
  const pieces: Piece[] = [];
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);

  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const parent = text.parentElement;
    if (!parent) continue;
    const style = getComputedStyle(parent);
    if (style.visibility === 'hidden') continue;
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

    [...(text.textContent ?? '')].forEach((character, index) => {
      if (!character.trim()) return;
      const range = document.createRange();
      range.setStart(text as Text, index);
      range.setEnd(text as Text, index + 1);
      const rect = range.getBoundingClientRect();
      const ink = pen.measureText(character);
      const line = ink.fontBoundingBoxAscent + ink.fontBoundingBoxDescent;
      const baseline = rect.top + (rect.height - line) / 2 + ink.fontBoundingBoxAscent;
      const width = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight;
      const height = ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent;

      const node = document.createElement('span');
      const glyph = document.createElement('span');
      glyph.textContent = character;
      Object.assign(glyph.style, {
        position: 'absolute',
        left: `${ink.actualBoundingBoxLeft}px`,
        top: `${ink.actualBoundingBoxAscent - ink.fontBoundingBoxAscent}px`,
        font: pen.font,
        letterSpacing: '0',
        lineHeight: `${line}px`,
        color: style.color,
      });
      node.append(glyph);
      pieces.push({
        node,
        source: host,
        x: rect.left - ink.actualBoundingBoxLeft + width / 2 - origin.left,
        y: baseline - ink.actualBoundingBoxAscent + height / 2 - origin.top,
        width,
        height,
      });
    });
  }
  return pieces;
};

const whole = (source: HTMLElement, origin: DOMRect): Piece => {
  const rect = source.getBoundingClientRect();
  const node = source.cloneNode(true) as HTMLElement;
  node.removeAttribute('data-drop');
  node.removeAttribute('data-mouse-content');
  if (node.matches('a, button')) node.tabIndex = -1;
  return {
    node,
    source,
    x: rect.left + rect.width / 2 - origin.left,
    y: rect.top + rect.height / 2 - origin.top,
    width: rect.width,
    height: rect.height,
  };
};

/**
 * Switches gravity on for everything in `stage` marked `data-drop`: copies
 * fall, the originals wait hidden where they were. Mark an element
 * `data-drop="letters"` to have its text come apart.
 *
 * Returns a function that flies the pieces home and removes every trace.
 * Matter is only downloaded here, the first time somebody asks for it.
 */
export const dropPieces = async (stage: HTMLElement, at: { x: number; y: number }) => {
  const { default: Matter } = await import('matter-js');
  const origin = stage.getBoundingClientRect();
  const sources = [...stage.querySelectorAll<HTMLElement>('[data-drop]')];
  const pieces = sources.flatMap((source) =>
    source.dataset.drop === 'letters' ? letters(source, origin) : [whole(source, origin)],
  );

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.dataset.mouseContent = 'Drag to throw';
  Object.assign(layer.style, { position: 'absolute', inset: '0', zIndex: '20', pointerEvents: 'none' });

  const engine = Matter.Engine.create({ gravity: { x: 0, y: 1.15 }, positionIterations: 8 });
  const width = origin.width;
  const floor = Math.min(origin.bottom, window.innerHeight) - origin.top;
  const wall = { isStatic: true, friction: 0.6 };
  Matter.Composite.add(engine.world, [
    Matter.Bodies.rectangle(width / 2, floor + 200, width + 800, 400, wall),
    Matter.Bodies.rectangle(-200, floor / 2, 400, floor * 4, wall),
    Matter.Bodies.rectangle(width + 200, floor / 2, 400, floor * 4, wall),
    Matter.Bodies.rectangle(width / 2, -400, width + 800, 400, wall),
  ]);

  const bodies: Body[] = pieces.map((piece) => {
    Object.assign(piece.node.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      margin: '0',
      width: `${piece.width}px`,
      height: `${piece.height}px`,
      maxWidth: 'none',
      transition: 'none',
      transform: centred(piece, piece.x, piece.y, 0),
      pointerEvents: 'auto',
      touchAction: 'none',
      userSelect: 'none',
      cursor: 'grab',
      willChange: 'transform',
    });
    layer.append(piece.node);

    const body = Matter.Bodies.rectangle(piece.x, piece.y, piece.width, Math.max(piece.height, 8), {
      restitution: 0.22,
      friction: 0.5,
      frictionAir: 0.012,
      density: 0.0012,
    });
    // A knock outward from the click, so the page breaks rather than sinks.
    const dx = piece.x - at.x;
    const dy = piece.y - at.y;
    const distance = Math.hypot(dx, dy) || 1;
    const knock = 9 * Math.exp(-distance / 420);
    Matter.Body.setVelocity(body, { x: (dx / distance) * knock, y: (dy / distance) * knock - 2 });
    Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.09);
    return body;
  });
  Matter.Composite.add(engine.world, bodies);

  sources.forEach((source) => {
    source.style.visibility = 'hidden';
  });
  stage.append(layer);

  let held: { grip: Constraint; body: Body; piece: Piece; moved: number } | null = null;
  const inStage = (event: PointerEvent) => {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const onDown = (event: PointerEvent) => {
    const index = pieces.findIndex((piece) => piece.node.contains(event.target as Node));
    if (index < 0) return;
    const point = inStage(event);
    const body = bodies[index];
    const grip = Matter.Constraint.create({
      pointA: point,
      bodyB: body,
      pointB: { x: point.x - body.position.x, y: point.y - body.position.y },
      length: 0,
      stiffness: 0.16,
      damping: 0.12,
    });
    Matter.Composite.add(engine.world, grip);
    held = { grip, body, piece: pieces[index], moved: 0 };
    pieces[index].node.style.cursor = 'grabbing';
  };
  const onMove = (event: PointerEvent) => {
    if (!held) return;
    held.moved += Math.abs(event.movementX) + Math.abs(event.movementY);
    held.grip.pointA = inStage(event);
  };
  const onUp = () => {
    if (!held) return;
    const { grip, piece, moved } = held;
    held = null;
    Matter.Composite.remove(engine.world, grip);
    piece.node.style.cursor = 'grab';
    if (moved < 6 && piece.source.matches('a, button')) piece.source.click();
  };
  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  // Stops text selection, link dragging and focus landing on a copy. Not done
  // on pointerdown: that would also silence the mousemove the cursor follows.
  layer.addEventListener('mousedown', (event) => event.preventDefault());
  layer.addEventListener('pointerdown', onDown);
  layer.addEventListener('click', onClick, true);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  const STEP = 1000 / 60;
  let raf = 0;
  let previous = performance.now();
  let owed = 0;
  const tick = (now: number) => {
    owed = Math.min(owed + now - previous, STEP * 4);
    previous = now;
    for (; owed >= STEP; owed -= STEP) Matter.Engine.update(engine, STEP);
    pieces.forEach((piece, index) => {
      const { position, angle } = bodies[index];
      piece.node.style.transform = centred(piece, position.x, position.y, angle);
    });
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  let done = false;
  const release = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    Matter.Engine.clear(engine);
    sources.forEach((source) => {
      source.style.visibility = '';
    });
    layer.remove();
  };

  /** `instant` skips the flight home, for when nobody is looking. */
  return (instant = false) =>
    new Promise<void>((resolve) => {
      cancelAnimationFrame(raf);
      layer.style.pointerEvents = 'none';
      const from = bodies.map(({ position, angle }) => ({
        x: position.x,
        y: position.y,
        angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
      }));
      const began = performance.now();
      const fly = (now: number) => {
        let moving = false;
        pieces.forEach((piece, index) => {
          const share = Math.min(Math.max((now - began - index * 7) / 720, 0), 1);
          if (share < 1) moving = true;
          const left = (1 - share) ** 4;
          const start = from[index];
          piece.node.style.transform = centred(
            piece,
            piece.x + (start.x - piece.x) * left,
            piece.y + (start.y - piece.y) * left,
            start.angle * left,
          );
        });
        if (moving && !done) raf = requestAnimationFrame(fly);
        else {
          release();
          resolve();
        }
      };
      if (instant || done) {
        release();
        resolve();
      } else {
        raf = requestAnimationFrame(fly);
      }
    });
};
