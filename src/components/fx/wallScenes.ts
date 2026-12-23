import { clamp, smooth } from './whileSeen';

// What the disc wall on the Experience page shows. Everything is drawn one
// disc at a time: 0 is a dark face, 1 a light one, 2 a yellow one.

/** Five columns a letter, lowest bit at the top. */
const LETTERS: Record<string, string> = {
  A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901',
  G: '3E41415173', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040',
  M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946',
  S: '2649494932', T: '03017F0103', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463',
  Y: '0304780403', Z: '6159494D43', '-': '0808080808', ' ': '0000000000',
};

/** Where there is land, two degrees to a bit, from Natural Earth. */
const LAND = Uint8Array.from(
  atob(
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOA/AP8DAAAAAAAAAAAAAAAAAAAAAAD8/////wMAAAAAAAAGAAAAAAAAAAAAoP/x//8fAPABAAAAwAMAAAAAAAAAQADMh////wAABAAACABgAAAAAAAAAADwUT8A/v8PAAAAAAwA/D8AOAAAAAAA8JHvD8D/fwAAAAAwIPz//wMDAADAAwD4w/4H/P8HAAAMAIL//////z8A/v//////////////A+Au2AAAAAAAAMD//////////////x8ALAAEAAAAAAAA4P//////////////7////////////wfw/////wAc4AEAAH7+//////////9/gP////8HeAAcAADw5////////////ADgAf7/f4AvAAAAAH78////////H8QAAAiA//8f8AcAAIBB4////////38ADwAAAPD//5//AQAAFBT/////////A3AAAAAA/v//+T8AAGDz//////////8DAwAAAMD/////AwAA+P//////////PwAAAAAA+P///2MAAAD+//////////8CAAAAAAD///8/AAAA4P//////////JwAAAAAA8P///wcAAAD+/+nz/////z8AAAAAAAD///8HAAAA/JgPPP//////MQAAAAAA8P//PwAAAOBH9v/n/////wcBAAAAAAD///8BAAAAPgD7f/7///8xEAAAAAAA4P//DwAAAMBhIP/n////f8YAAAAAAAD8//8AAAAA+AcA//////8jDwAAAAAAgP//AwAAAMD/APj/////PwgAAAAAAADw/x8AAAAA/n////////8HAAAAAAAAAPwHAwAAAOD////7////fwAAAAAAAACgHyAAAACA//9/f/7///8DAAAAAAAAAPQBAAAAAPz//+8v+v//PwAAAAAAAAAAHiAAAADA/////g////8EAAAAAAAAAOAhCAAAAPz//9//4D//AgAAAAAAAAAAPAMGAADA/////Qf84BcAAAAAAAAAAAA/AAAAAPz//58fgAf+QAAAAAAAAAAAAA8AAADg////ewA4gB8EAAAAAAAAAADAAAAAAPz///8BgAP4AQAAAAAAAAAAAAgOAADA////7wAwgAwYAAAAAAAAAAAA/w8AAPj///8HAAUIAAEAAAAAAAAAAID/AQAA////fwBAAAEQAAAAAAAAAAAA+P8AAODh//8DAAA0GAAAAAAAAAAAAID/HwAAAPj/HwAAgMMBAAAAAAAAAAAA/P8BAACA//8AAAA4HwAAAAAAAAAAAMD/fwAAAPz/BwAAAOMFAQAAAAAAAAAA/P8/AACA/z8AAABgbvABAAAAAAAAAOD//w8AAPD/AwAAAAQAfAIAAAAAAAAA/P//AQAA/z8AAACAA4APAAAAAAAAAID//w8AAPD/AwAAAAAAkAEAAAAAAAAA+P//AAAA/j8AAAAAAAAAAAAAAAAAAAD//wcAAPD/QwAAAACAIwAAAAAAAAAA8P9/AAAA/z8GAAAAAD8GAAAAAAAAAAD8/wcAAPD/cwAAAAD4fwAAAAAAAAAAgP8/AAAA/w8HAAAAgP8HAAAAAAAAAAD4/wMAAOD/MAAAAAD//wEAAAAAAAAAgP8fAAAA/g8DAAAA+P8fAAAAAAAAAAD4PwAAAOB/EAAAAID//wMAAAAAAAAAgP8DAAAA/AMAAAAA+P9/AAAAAAAAAAD8HwAAAMA/AAAAAID//wcAAAAAAAAAwP8BAAAA+AEAAAAA8P9/AAAAAAAAAAD8DwAAAIAPAAAAAAAP/gMAAAAAAAAAwD8AAAAAAAAAAAAAEIAfAAAAAAAAAAD+AwAAAAAAAAAAAAAA8AEgAAAAAAAA4AcAAAAAAAAAAAAAAAAAAAYAAAAAAAB+AAAAAAAAAAAAAAAAgAAwAAAAAAAA4AMAAAAAAAAAAAAAAAAIgAEAAAAAAAAeAAAAAAAAAAAAAAAAAAAMAAAAAAAA8AEAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAB4AOD53/8HAAAAAAAAAAAwAAAAAACA/P/h/////w8AAAAAAAAAwAcAAAD4////z///////fwAAAAAAOAb8AADA//////////////8HAAD4/////wMAAP7/////////////HwAA+P////8BAID///////////////8AAPL/////BwAO////////////////DwAA8v/////ncPD//////////////z8AAOD/////////////////////////HwAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  ),
  (letter) => letter.charCodeAt(0),
);

const isLand = (lon: number, lat: number) => {
  const x = Math.floor((((lon + 180) % 360) + 360) % 360 / 2);
  const at = clamp(Math.floor((90 - lat) / 2), 0, 89) * 180 + x;
  return ((LAND[at >> 3] >> (at & 7)) & 1) === 1;
};

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The wall as something to draw on. */
export class Board {
  cells: Uint8Array;

  constructor(
    public cols: number,
    public rows: number,
  ) {
    this.cells = new Uint8Array(cols * rows);
  }

  dot(x: number, y: number, face = 1) {
    const [col, row] = [Math.round(x), Math.round(y)];
    if (col >= 0 && row >= 0 && col < this.cols && row < this.rows) this.cells[row * this.cols + col] = face;
  }

  rect(x: number, y: number, w: number, h: number, face = 1) {
    for (let row = 0; row < h; row += 1) for (let col = 0; col < w; col += 1) this.dot(x + col, y + row, face);
  }

  frame(x: number, y: number, w: number, h: number, face = 1, soft = 0) {
    for (let col = soft; col < w - soft; col += 1) {
      this.dot(x + col, y, face);
      this.dot(x + col, y + h - 1, face);
    }
    for (let row = soft; row < h - soft; row += 1) {
      this.dot(x, y + row, face);
      this.dot(x + w - 1, y + row, face);
    }
    if (soft > 1) [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].forEach(([col, row]) => this.dot(x + col, y + row, face));
  }

  line(x1: number, y1: number, x2: number, y2: number, face = 1, gap = 0) {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
    for (let i = 0; i <= steps; i += 1) {
      if (gap > 0 && i % (gap * 2) >= gap) continue;
      this.dot(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, face);
    }
  }

  round(x: number, y: number, r: number, face = 1, hollow = false) {
    for (let row = Math.floor(-r); row <= r; row += 1) {
      for (let col = Math.floor(-r); col <= r; col += 1) {
        const far = Math.hypot(col, row);
        if (far <= r && (!hollow || far > r - 1.05)) this.dot(x + col, y + row, face);
      }
    }
  }

  /** Centred on x. Returns the row under it. */
  words(text: string, x: number, y: number, size = 1, face = 1) {
    const from = Math.round(x - ((text.length * 6 - 1) * size) / 2);
    [...text].forEach((letter, index) => {
      const code = LETTERS[letter] ?? LETTERS[' '];
      for (let col = 0; col < 5; col += 1) {
        const bits = parseInt(code.slice(col * 2, col * 2 + 2), 16);
        for (let row = 0; row < 7; row += 1) {
          if ((bits >> row) & 1) this.rect(from + (index * 6 + col) * size, y + row * size, size, size, face);
        }
      }
    });
    return y + 8 * size;
  }

  /** Rows of characters: a dot is nothing, 2 is yellow, x is dark. */
  stamp(art: string[], x: number, y: number, flip = false) {
    art.forEach((row, dy) =>
      [...row].forEach((mark, dx) => {
        if (mark === '.') return;
        this.dot(Math.round(x) + (flip ? row.length - 1 - dx : dx), Math.round(y) + dy, mark === 'x' ? 0 : mark === '2' ? 2 : 1);
      }),
    );
  }
}

const PERSON = ['.##.', '.##.', '....', '####', '####', '.##.', '.##.'];
const CAR = ['..#####...', '.##xx#x##.', '##########', '##########', '.xx....xx.'];

/** The Earth, seen from above one place. */
const globe = (board: Board, cx: number, cy: number, r: number, lon: number, lat: number) => {
  const tilt = (lat * Math.PI) / 180;
  for (let row = 1 - r; row < r; row += 1) {
    for (let col = 1 - r; col < r; col += 1) {
      const x = col / r;
      const y = -row / r;
      const flat = x * x + y * y;
      if (flat > 1) continue;
      const z = Math.sqrt(1 - flat);
      const up = Math.asin(clamp(z * Math.sin(tilt) + y * Math.cos(tilt), -1, 1));
      const along = Math.atan2(x, z * Math.cos(tilt) - y * Math.sin(tilt));
      const land = isLand(lon + (along * 180) / Math.PI, (up * 180) / Math.PI);
      if (land || flat > 1 - 2.1 / r) board.dot(cx + col, cy + row);
    }
  }
};

const pin = (board: Board, x: number, y: number, t: number) => {
  const beat = (t * 0.9) % 1;
  board.round(x, y, 3.4, 0);
  board.round(x, y, 2.3, 2);
  if (beat < 0.75) board.round(x, y, 4 + beat * 8, 2, true);
};

type Scene = (board: Board, area: Area, t: number) => void;

const middle = ({ x, y, w, h }: Area) => ({ cx: Math.round(x + w / 2), cy: Math.round(y + h / 2), unit: Math.min(w, h) });

/** The world turns until a city is facing you. */
const city =
  (name: string, lon: number, lat: number, from: number): Scene =>
  (board, area, t) => {
    const { cx, cy, unit } = middle(area);
    const r = Math.round(unit * 0.4);
    const turn = 1 - (1 - clamp(t / 2.4)) ** 3;
    globe(board, cx, cy - 4, r, lon + from * (1 - turn), lat - 4);
    if (turn > 0.97) {
      pin(board, cx, cy - 4 - Math.round((4 * r * Math.PI) / 180), t);
      board.words(name, cx, cy + r + 1, area.w > name.length * 12 + 6 && r > 26 ? 2 : 1, 2);
    }
  };

/** People leave for the world, or arrive from it. */
const volunteers =
  (out: boolean, months: string): Scene =>
  (board, area, t) => {
    const { cx, cy, unit } = middle(area);
    const r = Math.round(unit * 0.2);
    globe(board, cx, cy - 3, r, 78 + (out ? t : -t) * 9, 16);
    board.round(cx, cy - 3, r + 2, 1, true);
    const most = Math.hypot(area.w, area.h) * 0.42;
    for (let n = 0; n < 11; n += 1) {
      const a = n * 2.399 + 0.4;
      const share = (t * 0.2 + n / 11) % 1;
      const far = r + 5 + (out ? share : 1 - share) * (most - r);
      const x = cx + Math.cos(a) * far * 0.98 - 2;
      const y = cy - 3 + Math.sin(a) * far * 0.86 - 3;
      board.stamp(n % 3 === 0 ? PERSON.map((row) => row.replace(/#/g, '2')) : PERSON, x, y + Math.round(Math.abs(Math.sin(t * 7 + n)) * 1.2));
      // A short tail pointing back the way they came.
      const back = out ? -1 : 1;
      board.line(x + 2 + Math.cos(a) * back * 6, y + 3 + Math.sin(a) * back * 6, x + 2 + Math.cos(a) * back * 9, y + 3 + Math.sin(a) * back * 9);
    }
    board.rect(cx - months.length * 3 - 2, area.y + area.h - 11, months.length * 6 + 3, 11, 0);
    board.words(months, cx, area.y + area.h - 9, 1, 2);
  };

/** Everyone linked up, and a target being hit. */
const together: Scene = (board, area, t) => {
  const { cx, cy, unit } = middle(area);
  const count = 8;
  const ring = unit * 0.4;
  const shown = clamp(t / 2.6) * count * 1.4;
  const place = (n: number) => {
    const a = (n / count) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(a) * ring, y: cy + Math.sin(a) * ring };
  };
  for (let n = 0; n < count; n += 1) {
    const here = place(n);
    [1, 3].forEach((skip) => {
      const share = clamp(shown - n * 1.05 - skip * 0.3);
      const there = place(n + skip);
      if (share > 0) board.line(here.x, here.y, here.x + (there.x - here.x) * share, here.y + (there.y - here.y) * share, 1, skip === 3 ? 1 : 0);
    });
  }
  const pulse = (t * 0.7) % 1;
  const r = Math.round(unit * 0.15);
  board.round(cx, cy, r + 3, 0);
  [r, r * 0.66, r * 0.33].forEach((size, n) => board.round(cx, cy, size, n % 2 === 0 ? 1 : 0));
  board.round(cx, cy, Math.max(r * 0.33, 1.6), 2);
  if (t > 2 && pulse < 0.5) board.round(cx, cy, r + 2 + pulse * 12, 2, true);
  for (let n = 0; n < count; n += 1) {
    const { x, y } = place(n);
    board.round(x, y, 5.6, 0);
    board.stamp(PERSON, x - 2, y - 3);
  }
};

const handset = (board: Board, { cx, cy, unit }: { cx: number; cy: number; unit: number }) => {
  const h = Math.round(unit * 0.9);
  const w = Math.round(h * 0.54);
  const x = cx - Math.round(w / 2);
  const y = cy - Math.round(h / 2);
  board.frame(x, y, w, h, 1, 3);
  board.frame(x + 1, y + 1, w - 2, h - 2, 1, 3);
  board.rect(cx - 3, y + 3, 6, 1);
  return { x: x + 3, y: y + 6, w: w - 6, h: h - 10 };
};

/** One screen of the app after another, each building itself. */
const screens: Scene = (board, area, t) => {
  const inner = handset(board, middle(area));
  const each = 2.1;
  const now = Math.floor(t / each);
  const passed = t - now * each;
  const slide = Math.round((1 - smooth(clamp(passed / 0.45))) * inner.w);
  const page = (which: number, shift: number, grown: number) => {
    const clip = (x: number, y: number, w: number, h: number, face = 1) => {
      const left = Math.max(x + shift, inner.x);
      const right = Math.min(x + shift + w, inner.x + inner.w);
      if (right > left) board.rect(left, y, right - left, h, face);
    };
    const { x, y, w, h } = inner;
    const rows = Math.floor((h - 14) / 7);
    if (which % 4 === 0) {
      clip(x + 2, y + 2, Math.round(w * 0.55), 3, 2);
      for (let n = 0; n < Math.min(rows, grown * (rows + 1)); n += 1) {
        clip(x + 2, y + 9 + n * 7, 4, 4);
        clip(x + 8, y + 9 + n * 7, w - 12 - ((n * 5) % 7), 1);
        clip(x + 8, y + 12 + n * 7, Math.round((w - 12) * 0.6), 1);
      }
    } else if (which % 4 === 1) {
      const top = Math.round(h * 0.55 * grown);
      for (let row = 0; row < top; row += 1) for (let col = 0; col < w - 2; col += 1) if ((row % 7 === 0 || (col + row) % 9 === 0) && col > 0) clip(x + col, y + row, 1, 1);
      clip(x + 2, y + Math.round(h * 0.62), w - 6, 2);
      clip(x + 2, y + Math.round(h * 0.7), Math.round(w * 0.5), 2);
      if (grown > 0.8) clip(x + 2, y + h - 8, w - 4, 6, 2);
    } else if (which % 4 === 2) {
      for (let n = 0; n < 4; n += 1) {
        const size = Math.floor((w - 6) / 2);
        if (grown * 5 > n) clip(x + 2 + (n % 2) * (size + 2), y + 2 + Math.floor(n / 2) * (size + 2), size, size, n === 1 ? 2 : 1);
      }
      clip(x + 2, y + h - 12, Math.round((w - 4) * grown), 2);
      clip(x + 2, y + h - 7, Math.round((w - 4) * 0.6 * grown), 2);
    } else {
      const base = y + Math.round(h * 0.6);
      for (let n = 0; n < 5; n += 1) {
        const tall = Math.round((h * 0.5 * (0.4 + ((n * 37) % 60) / 100)) * grown);
        clip(x + 2 + n * Math.floor((w - 4) / 5), base - tall, Math.max(Math.floor((w - 4) / 5) - 1, 1), tall, n === 3 ? 2 : 1);
      }
      clip(x + 2, base + 4, w - 6, 2);
      clip(x + 2, base + 9, Math.round(w * 0.5), 2);
    }
  };
  if (slide > 0 && now > 0) page(now - 1, slide - inner.w, 1);
  page(now, now > 0 ? slide : 0, smooth(clamp((passed - 0.35) / 1)));
};

/** A trip, from the request to the drop. */
const trip: Scene = (board, area, t) => {
  const { cx, cy, unit } = middle(area);
  const w = Math.round(Math.min(area.w * 0.94, unit * 1.25));
  const h = Math.round(unit * 0.72);
  const x = cx - Math.round(w / 2);
  const y = cy - Math.round(h / 2) + 5;
  const at = (u: number, v: number) => ({ x: x + u * w, y: y + v * h });
  // Streets, faintly.
  [0.16, 0.5, 0.84].forEach((v) => board.line(x, at(0, v).y, x + w, at(0, v).y, 1, 1));
  [0.14, 0.46, 0.78].forEach((u) => board.line(at(u, 0).x, y, at(u, 0).x, y + h, 1, 1));
  const route = [at(0.14, 0.84), at(0.46, 0.84), at(0.46, 0.5), at(0.78, 0.5), at(0.78, 0.16)];
  const lengths = route.slice(1).map((to, n) => Math.hypot(to.x - route[n].x, to.y - route[n].y));
  const whole = lengths.reduce((sum, one) => sum + one, 0);
  const along = (share: number) => {
    let left = share * whole;
    for (let n = 0; n < lengths.length; n += 1) {
      if (left <= lengths[n] || n === lengths.length - 1) {
        const k = clamp(left / lengths[n]);
        return { x: route[n].x + (route[n + 1].x - route[n].x) * k, y: route[n].y + (route[n + 1].y - route[n].y) * k };
      }
      left -= lengths[n];
    }
    return route[0];
  };
  const clock = t % 10.5;
  const stage = clock < 1.9 ? 0 : clock < 3.6 ? 1 : clock < 8.3 ? 2 : 3;
  const share = stage < 2 ? 0 : stage === 2 ? smooth((clock - 3.6) / 4.7) : 1;
  if (stage > 0) {
    const drawn = stage === 1 ? clamp((clock - 1.9) / 1.2) : 1;
    for (let n = 0; n <= whole * drawn; n += 1) {
      const spot = along(n / whole);
      board.rect(Math.round(spot.x) - 1, Math.round(spot.y) - 1, 3, 3, n / whole < share ? 1 : 2);
    }
  }
  const end = route[route.length - 1];
  board.round(end.x, end.y, 4, 0);
  if (stage === 3) {
    board.line(end.x, end.y, end.x, end.y - 9);
    for (let n = 0; n < 5; n += 1) for (let m = 0; m < 8; m += 1) board.dot(end.x + 1 + m, end.y - 9 + n + Math.round(Math.sin(t * 6 + m)), (n + m) % 2 ? 2 : 1);
  } else board.round(end.x, end.y, 2.6, 2);
  const car = along(share);
  const wave = (t * 1.1) % 1;
  if (stage === 0 || stage === 2) board.round(car.x, car.y, 6 + wave * 9, stage === 0 ? 2 : 1, true);
  board.round(car.x, car.y, 6.4, 0);
  board.stamp(CAR, car.x - 5, car.y - 3 - (stage === 2 ? Math.round(Math.abs(Math.sin(t * 9))) : 0));
  const word = ['REQUEST', 'ACCEPTED', 'LIVE', 'COMPLETE'][stage];
  const big = area.h > 60 && area.w > word.length * 12;
  board.words(word, cx, y - (big ? 18 : 10), big ? 2 : 1, 2);
};

/** A form that will not take a wrong answer. */
const report: Scene = (board, area, t) => {
  const { cx, cy, unit } = middle(area);
  const h = Math.round(unit * 0.92);
  const w = Math.round(h * 0.74);
  const x = cx - Math.round(w / 2);
  const y = cy - Math.round(h / 2);
  board.frame(x, y, w, h, 1, 2);
  board.rect(cx - 7, y - 2, 14, 5);
  const arm = Math.max(Math.round(unit * 0.05), 2);
  const top = y + 8;
  board.rect(cx - arm / 2, top, arm, arm * 3, 2);
  board.rect(cx - arm * 1.5, top + arm, arm * 3, arm, 2);
  const first = top + arm * 3 + 5;
  const step = 10;
  const rows = Math.floor((y + h - first - 3) / step);
  const clock = t % (rows * 0.9 + 3);
  for (let n = 0; n < rows; n += 1) {
    const since = clock - 0.5 - n * 0.9;
    const row = first + n * step;
    const wrong = n === 2 && since > 0 && since < 1.1;
    const shake = wrong ? Math.round(Math.sin(t * 30) * 1.4) : 0;
    const left = x + 5 + shake;
    board.frame(left, row, 7, 7);
    const wide = w - 24;
    const filled = Math.round(wide * clamp((since + 0.7) / 0.6) * (0.65 + ((n * 41) % 35) / 100));
    board.rect(left + 11, row + 1, filled, 2, wrong ? 2 : 1);
    board.rect(left + 11, row + 5, Math.round(filled * 0.55), 1);
    if (since < 0) continue;
    if (wrong) {
      board.line(left + 1, row + 1, left + 5, row + 5, 2);
      board.line(left + 5, row + 1, left + 1, row + 5, 2);
    } else {
      board.line(left + 1, row + 3, left + 3, row + 5, 2);
      board.line(left + 3, row + 5, left + 8, row, 2);
    }
  }
};

/** In the order the page tells it. The opening is drawn by the wall itself. */
export const SCENES: Record<string, Scene> = {
  bengaluru: city('BENGALURU', 77.6, 12.97, -150),
  outgoing: volunteers(true, 'OCT-JAN'),
  incoming: volunteers(false, 'FEB-MAR'),
  together,
  cairo: city('CAIRO', 31.24, 30.04, 110),
  screens,
  trip,
  report,
};
