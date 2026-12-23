import type { CSSProperties } from 'react';
import { projects } from '../../data/projects';

/** The six balloon letters of his name on the landing page, in order. */
export const LETTERS = ['#e8452f', '#ffc928', '#17a35b', '#ff7fa5', '#4a8cff', '#ff8a34'];
const [RED, , GREEN, PINK, BLUE, ORANGE] = LETTERS;

/** Each project keeps one of them wherever it turns up. Yellow is the site's own. */
const ORDER = [BLUE, GREEN, RED, ORANGE, PINK];
export const colourOf = (id: string) => ORDER[Math.max(projects.findIndex((project) => project.id === id), 0) % ORDER.length];

/** For the `paint` and `paint-hover` classes: which colour to use. */
export const painted = (hex: string) =>
  ({ '--paint': [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(' ') }) as CSSProperties;
