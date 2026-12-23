import * as THREE from 'three';

/** What one model in world.bin looks like. Written by blender/kit.py. */
interface Entry {
  size: number;
  verts: number;
  tris: number;
  wide: boolean;
  pos: number;
  nor: number;
  out: number;
  col: number;
  idx: number;
}

export type Models = Map<string, THREE.BufferGeometry>;

/** Unpacks every model out of the one file Blender wrote. */
export const loadModels = async (url: string): Promise<Models> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`no models: ${response.status}`);
  let raw = await response.arrayBuffer();
  // Zipped on disk, though a server may have unzipped it on the way.
  const [first, second] = new Uint8Array(raw, 0, 2);
  if (first === 0x1f && second === 0x8b) {
    raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const length = new DataView(raw).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, length))) as Record<string, Entry>;
  const base = 4 + length;
  return new Map(
    Object.entries(index).map(([name, { size, verts, tris, wide, pos, nor, out, col, idx }]) => {
      const shape = new THREE.BufferGeometry();
      // Stored as whole numbers, a share of the model's own size.
      const packed = new Int16Array(raw, base + pos, verts * 4);
      const place = new Float32Array(verts * 3);
      for (let i = 0; i < verts; i += 1) {
        for (let axis = 0; axis < 3; axis += 1) place[i * 3 + axis] = (packed[i * 4 + axis] / 32760) * size;
      }
      shape.setAttribute('position', new THREE.BufferAttribute(place, 3));
      shape.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(raw, base + nor, verts * 4), 4, true));
      shape.setAttribute('a_out', new THREE.BufferAttribute(new Int8Array(raw, base + out, verts * 4), 4, true));
      shape.setAttribute('color', new THREE.BufferAttribute(linear(new Uint8Array(raw, base + col, verts * 4)), 3));
      const Kind = wide ? Uint32Array : Uint16Array;
      shape.setIndex(new THREE.BufferAttribute(new Kind(raw, base + idx, tris), 1));
      shape.computeBoundingSphere();
      return [name, shape];
    }),
  );
};

const linear = (bytes: Uint8Array) => {
  const colour = new THREE.Color();
  const out = new Float32Array((bytes.length / 4) * 3);
  for (let i = 0; i < bytes.length / 4; i += 1) {
    colour.setRGB(bytes[i * 4] / 255, bytes[i * 4 + 1] / 255, bytes[i * 4 + 2] / 255, THREE.SRGBColorSpace);
    out.set([colour.r, colour.g, colour.b], i * 3);
  }
  return out;
};

/** Which world a thing belongs to: both, Delhi, or the Moon. */
export type Side = 0 | 1 | 2;

/**
 * Two worlds stand in the same place. A bubble grows out of the bike, and
 * whatever is inside it is the Moon while whatever is outside is still Delhi.
 */
export const bubble = { centre: { value: new THREE.Vector3(0, 1, 0) }, reach: { value: 0 } };

/**
 * And both start as a page of an inked comic, in black, white and dots, like
 * the rest of the site. Colour floods out of the bike the same way, `reach`
 * from it. `dot` is how many pixels one dot of the printing takes.
 */
export const colour = { reach: { value: 0 }, dot: { value: 6 } };

export const fronts = { u_centre: bubble.centre, u_reach: bubble.reach, u_wash: colour.reach, u_dot: colour.dot };

export const CUT = `
uniform vec3 u_centre;
uniform float u_reach;
varying vec3 v_world;
float bubbleEdge(vec3 p) {
  vec3 d = p - u_centre;
  float a = atan(d.y, d.x);
  return length(d) + sin(a * 9. + p.z * 1.7) * .12 + sin(a * 5. - p.z * 2.3) * .1 - u_reach;
}
uniform float u_wash;
uniform float u_dot;
// Takes and gives light, not screen values.
vec3 wash(vec3 c, vec3 p) {
  vec3 d = p - u_centre;
  float a = atan(d.y, d.x);
  float edge = length(d) + sin(a * 7. - p.z * 1.3) * .2 + sin(a * 13. + p.z * 2.1) * .09 - u_wash;
  float grey = pow(dot(c, vec3(.2126, .7152, .0722)), .4545);
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / u_dot;
  float size = .62 * (1. - smoothstep(.2, .8, grey));
  float ink = smoothstep(size + .09, size - .09, length(fract(q) - .5));
  vec3 page = vec3(pow(mix(.965, .085, ink), 2.2));
  c = edge > 0. ? page : c;
  return mix(c, vec3(1., .58, .021), smoothstep(.42, 0., abs(edge)) * step(.02, u_wash));
}`;

const cutLine = (side: Side) =>
  side === 0 ? '' : `if (${side === 1 ? '' : '-'}bubbleEdge(v_world) < 0.) discard;`;

const ramp = (() => {
  const steps = new Uint8Array([118, 196, 255]);
  const texture = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
})();

/** Flat cartoon shading in three steps, with a bright rim where the bubble cuts. */
export const paint = (side: Side, extra: THREE.MeshToonMaterialParameters = {}) => {
  const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...extra });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fronts);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 v_world;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nv_world = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CUT}`)
      .replace('#include <clipping_planes_fragment>', cutLine(side))
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
         ${side === 0 ? '' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .86, .45), smoothstep(.34, .0, abs(bubbleEdge(v_world))));'}
         gl_FragColor.rgb = wash(gl_FragColor.rgb, v_world);`,
      );
  };
  material.customProgramCacheKey = () => `paint${side}`;
  return material;
};

/** The ink line round everything: the same shape, turned inside out and swollen. */
export const ink = (side: Side) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...fronts },
    vertexShader: `
      attribute vec4 a_out;
      varying vec3 v_world;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.);
        vec3 way = dot(a_out.xyz, a_out.xyz) < .1 ? vec3(0.) : normalize(mat3(modelMatrix) * a_out.xyz);
        float far = -(viewMatrix * at).z;
        at.xyz += way * (.011 + far * .0011);
        v_world = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `${CUT}
      void main() {
        ${cutLine(side)}
        gl_FragColor = vec4(.045, .03, .07, 1.);
      }`,
  });
