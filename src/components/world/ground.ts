import * as THREE from 'three';

/** Radius of the planet at the road. */
export const R = 10;
/** The road runs round it between these two depths. */
export const ROAD = { near: 1.35, far: -1.45 };

const TURNS = 252;
const ROWS = [6.6, 5.6, 4.6, 3.7, 2.9, 2.2, 1.62, 1.6, 1.37, 1.35, 0.06, 0.05, -0.05, -0.06, -1.45, -1.47, -1.7, -1.72, -2.6, -3.6, -4.7, -5.6, -6.6, -7.7, -8.9, -10.2, -11.6];

const wave = (a: number, z: number, seed: number) =>
  Math.sin(a * 5 + seed + z * 0.6) * 0.5 +
  Math.sin(a * 11 - z * 0.9 + seed * 2.1) * 0.3 +
  Math.sin(a * 17 + z * 1.7 + seed * 0.7) * 0.2;

/** How far the ground stands above the road. */
export const height = (a: number, z: number, moon: boolean) => {
  if (z > ROAD.near + 0.02 && z < 1.61) return 0.09;
  if (z < ROAD.far - 0.01 && z > -1.71) return 0.09;
  if (z >= ROAD.far && z <= ROAD.near) return 0;
  if (z > 0) {
    const down = Math.max(z - 2.2, 0);
    return -down * down * 0.2 + wave(a, z, 1) * Math.min(down, 1) * 0.12;
  }
  const back = Math.max(-z - 4.3, 0);
  const hill = Math.min(back / 2.6, 1) * (moon ? 0.9 : 1.25 + wave(a, z, 4) * 1.1);
  const drop = Math.max(-z - 8, 0);
  return hill - drop * drop * 0.32 + wave(a, z, 2) * 0.06;
};

const hex = (value: string) => new THREE.Color(value);
const DELHI = { grass: ['#8bd04f', '#84ca4a', '#92d555'], hill: ['#5fb947', '#6cc24e', '#54ad45'], road: '#565a68', dash: '#fff6dd', kerb: ['#ffd02e', '#2a2833'] };
const LUNAR = { grass: ['#c9c2e9', '#c2bae5', '#cfc9ed'], hill: ['#a79dd6', '#b3aadd', '#9a90cc'], road: '#3a3360', dash: '#6ff2d0', kerb: ['#ff7fd1', '#8b6bff'] };

/**
 * The planet, as a band wrapped round an axis that points at the viewer: road
 * in the middle, verge this side of it, hills on the far side.
 */
export const ground = (moon: boolean) => {
  const look = moon ? LUNAR : DELHI;
  const place: number[] = [];
  const tint: number[] = [];
  const point = (step: number, z: number) => {
    const a = (step / TURNS) * Math.PI * 2;
    const r = R + height(a, z, moon);
    return [Math.sin(a) * r, Math.cos(a) * r, z];
  };
  for (let row = 0; row < ROWS.length - 1; row += 1) {
    const [near, far] = [ROWS[row], ROWS[row + 1]];
    const mid = (near + far) / 2;
    for (let step = 0; step < TURNS; step += 1) {
      let colour: THREE.Color;
      if (mid < ROAD.near && mid > ROAD.far) {
        const dash = Math.abs(mid) < 0.05 && step % 6 < 3;
        colour = hex(dash ? look.dash : look.road);
      } else if ((mid > ROAD.near && mid < 1.62) || (mid < ROAD.far && mid > -1.72)) {
        colour = hex(look.kerb[Math.floor(step / 2) % 2]);
      } else {
        const pick = Math.abs(Math.floor(Math.sin(step * 12.9 + row * 78.2) * 43758.5)) % 3;
        colour = hex((mid < -4.4 ? look.hill : look.grass)[pick]);
      }
      const [a, b, c, d] = [point(step, near), point(step + 1, near), point(step + 1, far), point(step, far)];
      place.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i < 6; i += 1) tint.push(colour.r, colour.g, colour.b);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  shape.computeVertexNormals();
  return shape;
};
