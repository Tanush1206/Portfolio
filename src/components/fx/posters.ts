import { LETTERS, colourOf } from './palette';

/**
 * The faces of the project cube, drawn on canvases. Each is a big true figure
 * from the project's own write-up over a sketch of the idea. They are cut
 * into nine tiles, so nothing that matters sits on a third.
 */
const SIZE = 1020;
const SANS = 'Inter, ui-sans-serif, system-ui, sans-serif';
const MONO = '"Geist Mono", ui-monospace, monospace';

type Sketch = (pen: CanvasRenderingContext2D, ink: string) => void;
interface Poster {
  /** Left out, it is the project's own colour. */
  page?: string;
  figure?: string;
  caption?: string;
  sketch: Sketch;
}

/** The same scatter every time, without storing one. */
const random = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};

/** A menu of moves, ranked, with the chosen one filled in. */
const ranking: Sketch = (pen, ink) => {
  pen.fillStyle = ink;
  [0.94, 0.62, 0.55, 0.4, 0.33, 0.21].forEach((score, row) => {
    const y = 70 + row * 98;
    pen.globalAlpha = row === 0 ? 1 : 0.2;
    pen.beginPath();
    pen.roundRect(60, y, 900 * score, 66, 33);
    pen.fill();
  });
  pen.globalAlpha = 1;
};

/** Segments as points in space, and the five nearest the question. */
const retrieval: Sketch = (pen, ink) => {
  const next = random(11);
  const middle = { x: 560, y: 330 };
  const points = Array.from({ length: 130 }, () => ({ x: 40 + next() * 940, y: 40 + next() * 590 }));
  points.sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  pen.lineWidth = 6;
  points.forEach(({ x, y }, index) => {
    const near = index < 5;
    if (near) {
      pen.beginPath();
      pen.moveTo(middle.x, middle.y);
      pen.lineTo(x, y);
      pen.stroke();
    }
    pen.globalAlpha = near ? 1 : 0.35;
    pen.beginPath();
    pen.arc(x, y, near ? 20 : 8, 0, 7);
    pen.fill();
    pen.globalAlpha = 1;
  });
  pen.lineWidth = 9;
  pen.beginPath();
  pen.arc(middle.x, middle.y, 190, 0, 7);
  pen.setLineDash([26, 20]);
  pen.stroke();
  pen.setLineDash([]);
  pen.beginPath();
  pen.arc(middle.x, middle.y, 34, 0, 7);
  pen.fill();
};

/** One tick for each of the 58 tests. */
const ticks: Sketch = (pen, ink) => {
  pen.strokeStyle = ink;
  pen.lineWidth = 11;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  for (let i = 0; i < 58; i += 1) {
    const x = 84 + (i % 10) * 92;
    const y = 88 + Math.floor(i / 10) * 98;
    pen.beginPath();
    pen.moveTo(x - 20, y);
    pen.lineTo(x - 5, y + 17);
    pen.lineTo(x + 24, y - 20);
    pen.stroke();
  }
};

/** The shape of a ROC curve over the coin-toss line. */
const curve: Sketch = (pen, ink) => {
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  const path = () => {
    pen.beginPath();
    pen.moveTo(60, 630);
    pen.bezierCurveTo(150, 260, 380, 120, 960, 70);
  };
  path();
  pen.lineTo(960, 630);
  pen.closePath();
  pen.globalAlpha = 0.16;
  pen.fill();
  pen.globalAlpha = 1;
  pen.lineWidth = 16;
  path();
  pen.stroke();
  pen.lineWidth = 6;
  pen.setLineDash([22, 20]);
  pen.beginPath();
  pen.moveTo(60, 630);
  pen.lineTo(960, 70);
  pen.stroke();
  pen.setLineDash([]);
};

const monogram: Sketch = (pen, ink) => {
  pen.fillStyle = ink;
  pen.font = `800 640px ${SANS}`;
  pen.textAlign = 'center';
  pen.fillText('TT', SIZE / 2, 740);
};

const dots: Sketch = (pen, ink) => {
  pen.fillStyle = ink;
  for (let i = 0; i < 81; i += 1) {
    pen.beginPath();
    pen.arc(66 + (i % 9) * 111, 66 + Math.floor(i / 9) * 111, 9 + ((i * 7) % 5) * 6, 0, 7);
    pen.fill();
  }
};

const INK = '#111114';

/** Keyed by project id. */
const POSTERS: Record<string, Poster> = {
  'pokemon-tcg-move-prediction': { figure: '57.4%', caption: 'Top-1, random is 21.7%', sketch: ranking },
  'rag-based-ai': { figure: 'Top 5', caption: 'Segments per question', sketch: retrieval },
  'llm-utility-lab': { figure: '58', caption: 'pytest tests in CI', sketch: ticks },
  'customer-churn-prediction': { figure: '84.1%', caption: 'ROC-AUC, held out', sketch: curve },
};
const SPARE: Poster[] = [
  { page: LETTERS[3], sketch: monogram },
  { page: '#f4f4f5', sketch: dots },
];

/** One canvas for each face: the projects first, then whatever is left over. */
export const drawPosters = (ids: string[]) => {
  let spare = 0;
  return Array.from({ length: 6 }, (_, face) => {
    let poster = POSTERS[ids[face]];
    if (!poster) {
      poster = SPARE[spare % SPARE.length];
      spare += 1;
    }
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('2d canvas unavailable');
    pen.fillStyle = poster.page ?? colourOf(ids[face]);
    pen.fillRect(0, 0, SIZE, SIZE);
    poster.sketch(pen, INK);
    pen.fillStyle = INK;
    pen.textAlign = 'left';
    if (poster.figure) {
      pen.font = `700 260px ${SANS}`;
      pen.letterSpacing = '-12px';
      pen.fillText(poster.figure, 48, 878);
      pen.letterSpacing = '0px';
    }
    if (poster.caption) {
      pen.font = `500 44px ${MONO}`;
      pen.fillText(poster.caption, 60, 966);
    }
    return canvas;
  });
};
