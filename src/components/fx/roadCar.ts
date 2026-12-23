import * as THREE from 'three';
import { loadModels } from '../world/kit';
import roadUrl from '../world/road.bin?url';
import { clamp, ease, smooth } from './whileSeen';

/** Where the car pulls up on one panel, in pixels: from its middle, and up from its foot. */
export interface Spot {
  x: number;
  up: number;
  /** Parked across the road, where there is little height, or up along it. */
  across: boolean;
}

/** What the road is doing this frame. */
export interface Drive {
  dt: number;
  /** Milliseconds since the last scroll. */
  idle: number;
  /** How much road has gone under the bottom of the screen, in pixels. */
  shown: number;
  /** 1 with the road laid down, 0 with a panel standing up straight. */
  tilt: number;
  /** The panel being stopped at. */
  stop: number;
}

export interface RoadCar {
  /** Sizes and places everything again. `size` is the length of the car. */
  lay: (size: number, stops: number[], spots: Spot[]) => void;
  /** Draws a frame, and answers whether anything still moves. */
  drive: (now: Drive) => boolean;
  dispose: () => void;
}

/** Milliseconds without scrolling before it brakes, before the pin falls, and before the pin is in. */
const BRAKE = 130;
const DROP = 330;
export const PINNED = 470;
/** How long the car is in the model's own units. */
const LONG = 2.1;
/** Which way it faces when parked across or along, in radians to the left of straight on. */
const yawOf = ({ across }: Spot) => (across ? 1.45 : 0.32);
/** How far up the screen it drives. */
const AHEAD = 0.2;

const INK = 0x14131a;
const LIT = new THREE.Color(1.9, 0.16, 0.16);
const DIM = new THREE.Color(0.55, 0.45, 0.45);

/** The same turn, said the shortest way round from `from`. */
const nearest = (turn: number, from: number) => turn + Math.round((from - turn) / (Math.PI * 2)) * Math.PI * 2;

/**
 * A toy car on the project road, and the pins it leaves behind. The road is
 * laid down by CSS; this looks through exactly the same lens, so the wheels
 * stay on it. Standing up straight, a panel is seen from above, and so is
 * the car.
 */
export const createRoadCar = async (canvas: HTMLCanvasElement, road: HTMLElement, tiltBy: number): Promise<RoadCar> => {
  const models = await loadModels(roadUrl);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = false;

  /** x runs across the road, y along it and z up off it, all in pixels. */
  const plane = new THREE.Group();
  const ground = new THREE.Group();
  plane.add(ground);
  scene.add(plane);

  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  ground.add(sun, sun.target, new THREE.AmbientLight(0xffffff, 1.35));

  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.3, depthWrite: false }));
  shade.receiveShadow = true;
  ground.add(shade);

  const steps = new THREE.DataTexture(new Uint8Array([150, 212, 255]), 3, 1, THREE.RedFormat);
  steps.minFilter = THREE.NearestFilter;
  steps.magFilter = THREE.NearestFilter;
  steps.needsUpdate = true;
  const paint = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const line = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { u_wide: { value: 2 }, u_ink: { value: new THREE.Color(INK) } },
    vertexShader: `
      attribute vec4 a_out;
      uniform float u_wide;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.);
        vec3 way = dot(a_out.xyz, a_out.xyz) < .1 ? vec3(0.) : normalize(normalMatrix * a_out.xyz);
        gl_Position = projectionMatrix * (at + vec4(way * u_wide, 0.));
      }`,
    fragmentShader: `
      uniform vec3 u_ink;
      void main() {
        gl_FragColor = vec4(u_ink, 1.);
        #include <colorspace_fragment>
      }`,
  });

  /** Models point along x with y up. Here they point along y with z up. */
  const upright = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
  const stand = () => {
    const outer = new THREE.Group();
    const inner = new THREE.Group();
    inner.applyMatrix4(upright);
    outer.add(inner);
    ground.add(outer);
    return { outer, inner };
  };
  const part = (name: string, material: THREE.Material = paint) => {
    const mesh = new THREE.Mesh(models.get(name), material);
    mesh.castShadow = true;
    mesh.add(new THREE.Mesh(models.get(name), line));
    return mesh;
  };

  const car = stand();
  const body = new THREE.Group();
  body.add(part('car'), part('lamps', glow));
  car.inner.add(body);
  const wheels = [0.62, -0.62].flatMap((x) =>
    [-0.5, 0.5].map((z) => {
      const hub = new THREE.Group();
      hub.position.set(x, 0.235, z);
      const wheel = part('wheel');
      hub.add(wheel);
      car.inner.add(hub);
      return { hub, wheel, front: x > 0 };
    }),
  );

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1, 56),
    new THREE.MeshBasicMaterial({ color: 0xea2a2f, transparent: true, depthWrite: false }),
  );
  ring.visible = false;
  ground.add(ring);

  const cloud = new THREE.IcosahedronGeometry(1, 3);
  const puffs = Array.from({ length: 14 }, () => {
    const mesh = new THREE.Mesh(cloud, new THREE.MeshBasicMaterial({ color: 0xc9cad1, transparent: true, depthWrite: false }));
    mesh.visible = false;
    ground.add(mesh);
    return { mesh, age: 1, x: 0, y: 0 };
  });
  let nextPuff = 0;

  interface Pin {
    outer: THREE.Group;
    needle: THREE.Object3D;
    bead: THREE.Object3D;
    /** Not here yet, on its way down, or in. */
    state: 'away' | 'falling' | 'in';
    fall: number;
    bend: number;
    bendBy: number;
    /** The car has gone since, so it may be greeted again. */
    left: boolean;
  }
  let pins: Pin[] = [];
  let stops: number[] = [];
  let spots: Spot[] = [];
  let unit = 1;
  let wide = 0;
  let tall = 0;

  // The car: across, up the screen, how fast, which way, and how it sits.
  const at = { x: 0, v: -400, vx: 0, vv: 0, yaw: 0, nose: 0, noseBy: 0, roll: 0, hop: 0, hopBy: 0 };
  let last = -1;
  let parked = false;
  let ringAge = 1;

  const lay: RoadCar['lay'] = (size, newStops, newSpots) => {
    wide = road.clientWidth;
    tall = road.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wide, tall, false);

    // The same eye the CSS has: this far off, and this far down the screen.
    const look = getComputedStyle(road);
    const far = parseFloat(look.perspective);
    const [across, down] = look.perspectiveOrigin.split(' ').map(parseFloat);
    const near = far / 12;
    const k = near / far;
    camera.projectionMatrix.makePerspective(-across * k, (wide - across) * k, down * k, (down - tall) * k, near, far + tall * 7);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.matrix.makeTranslation(0, 0, far);
    camera.updateMatrixWorld(true);
    plane.position.set(wide / 2 - across, down - tall, 0);

    unit = size / LONG;
    stops = newStops;
    spots = newSpots;
    line.uniforms.u_wide.value = clamp(size * 0.0085, 1, 2.6);
    shade.scale.set(size * 5, size * 5, 1);
    const reach = size * 2;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: size * 9 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = size * 0.006;
    while (pins.length < spots.length) {
      const { outer, inner } = stand();
      const needle = part('needle');
      const bead = part('bead');
      inner.add(needle, bead);
      outer.visible = false;
      pins.push({ outer, needle, bead, state: 'away', fall: 0, bend: 0, bendBy: 0, left: true });
    }
    if (last < 0) at.v = -size;
  };

  const puff = (x: number, y: number) => {
    const one = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % puffs.length;
    Object.assign(one, { age: 0, x: x + (Math.random() - 0.5) * unit * 0.4, y: y + (Math.random() - 0.5) * unit * 0.3 });
  };

  const drive: RoadCar['drive'] = ({ dt, idle, shown, tilt, stop }) => {
    if (wide === 0 || dt === 0) return true;
    const pace = last < 0 ? 0 : (shown - last) / dt;
    last = shown;
    const spot = spots[stop];
    const stopping = idle > BRAKE;

    // Across the road and up it, on a spring that never overshoots.
    const pull = stopping ? 11 : 6;
    const toX = stopping ? spot.x : Math.sin(shown / (tall * 0.55)) * wide * 0.07;
    const toV = stopping ? stops[stop] + spot.up - shown : tall * AHEAD;
    at.vx += (pull * pull * (toX - at.x) - 2 * pull * at.vx) * dt;
    at.vv += (pull * pull * (toV - at.v) - 2 * pull * at.vv) * dt;
    at.x += at.vx * dt;
    at.v += at.vv * dt;
    const speed = pace + at.vv;

    // It turns to where it goes, the whole way round if you scroll back up.
    const steer = Math.atan2(-at.vx, Math.max(Math.abs(speed), unit * 2));
    let toYaw = at.yaw;
    if (stopping) toYaw = nearest(yawOf(spot), at.yaw);
    else if (Math.abs(speed) > unit * 0.8) toYaw = nearest(speed > 0 ? steer : Math.PI - steer, at.yaw);
    const turn = (toYaw - at.yaw) * ease(dt, stopping ? 0.13 : 0.11);
    at.yaw += turn;

    // The nose dips when it brakes, and it leans out of a bend.
    const push = clamp((stopping ? -1 : 0.35) * Math.min(Math.abs(speed) / (unit * 9), 1), -1, 1);
    at.noseBy += (190 * (push * 0.085 - at.nose) - 15 * at.noseBy) * dt;
    at.nose += at.noseBy * dt;
    at.roll += (clamp((turn / dt) * 0.03, -0.09, 0.09) - at.roll) * ease(dt, 0.09);
    at.hopBy += (-260 * at.hop - 17 * at.hopBy) * dt;
    at.hop += at.hopBy * dt;

    // Seen from above, things that stick up far would lean out of the page.
    const height = 0.42 + 0.58 * smooth(tilt);
    const y = shown + at.v;
    ground.position.y = -shown;
    plane.rotation.x = (-tilt * tiltBy * Math.PI) / 180;
    car.outer.position.set(at.x, y, 0);
    car.outer.rotation.z = at.yaw;
    car.outer.scale.set(unit, unit, unit * height);
    const buzz = Math.min(Math.abs(speed) / (unit * 12), 1) * Math.sin(shown * 0.09) * 0.012;
    body.position.y = Math.max(at.hop, -0.05) + buzz;
    body.rotation.set(at.roll, 0, at.nose);
    wheels.forEach(({ hub, wheel, front }) => {
      hub.rotation.y = front ? clamp((toYaw - at.yaw) * 1.2, -0.5, 0.5) : 0;
      wheel.rotation.z -= (Math.hypot(speed, at.vx) * Math.sign(speed || 1) * dt) / (unit * 0.235);
    });
    glow.color.lerp(stopping ? LIT : DIM, ease(dt, 0.05));

    const near = Math.hypot(toX - at.x, toV - at.v) < unit * 0.5;
    if (!stopping && parked) for (let i = 0; i < 4; i += 1) puff(at.x, y - unit * 0.9);
    if (stopping && !parked && Math.abs(speed) > unit * 2 && Math.random() < dt * 24) puff(at.x, y);
    parked = stopping && near;
    puffs.forEach((one) => {
      one.age = Math.min(one.age + dt / 0.55, 1);
      one.mesh.visible = one.age < 1;
      one.mesh.position.set(one.x, one.y, unit * (0.12 + one.age * 0.3) * height);
      one.mesh.scale.setScalar(unit * (0.07 + smooth(one.age) * 0.17));
      (one.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - one.age) * 0.75;
    });

    // The pin falls as it pulls up. Going in shakes the car, the road and itself.
    let restless = false;
    pins.forEach((pin, which) => {
      const its = spots[which];
      if (!its) return;
      const here = which === stop && idle > DROP;
      if (which !== stop || !stopping) pin.left = true;
      if (here && pin.state === 'away') pin.state = 'falling';
      let hit = false;
      if (pin.state === 'falling') {
        pin.fall = Math.min(pin.fall + (dt * 1000) / (PINNED - DROP), 1);
        if (pin.fall === 1) {
          pin.state = 'in';
          hit = true;
        }
      } else if (here && pin.left && pin.state === 'in') hit = true;
      if (hit) {
        pin.left = false;
        pin.bendBy = 9;
        at.hopBy = 1.5;
        ringAge = 0;
        ring.position.set(its.x + pinAside(its), stops[which] + its.up, 1);
      }
      pin.bendBy += (-420 * pin.bend - 9 * pin.bendBy) * dt;
      pin.bend += pin.bendBy * dt;
      if (Math.abs(pin.bend) > 0.002 || Math.abs(pin.bendBy) > 0.03) restless = true;

      const far = stops[which] + its.up - shown;
      pin.outer.visible = pin.state !== 'away' && far > -tall && far < tall * 6;
      pin.outer.position.set(its.x + pinAside(its), stops[which] + its.up, (1 - pin.fall * pin.fall) * unit * 4.5 * height);
      // Leaning over as the page stands up, or from above it would be a dot.
      const over = 1 - smooth(tilt);
      const [back, aside] = its.across ? [0.3, 1.3] : [0.75, 0.65];
      pin.outer.rotation.set(-0.1 - over * back + pin.bend * 0.4, 0.2 - over * aside + pin.bend, 0);
      pin.outer.scale.setScalar(unit);
      const long = 1.05 - over * 0.35;
      pin.needle.scale.y = long;
      pin.bead.position.y = 1.32 * long;
    });

    ringAge = Math.min(ringAge + dt / 0.5, 1);
    ring.visible = ringAge < 1;
    ring.scale.setScalar(unit * (0.15 + (1 - (1 - ringAge) ** 3) * 1.05));
    ring.material.opacity = (1 - ringAge) * 0.9;

    shade.position.set(at.x, y, 0.2);
    sun.target.position.set(at.x, y, 0);
    sun.position.set(at.x - unit * 3.4, y - unit * 2.4, unit * 7);
    renderer.render(scene, camera);
    return restless || idle < 900 || !near || ringAge < 1 || Math.abs(at.yaw - toYaw) > 0.004 || Math.abs(at.vx) + Math.abs(at.vv) > 2;
  };
  /** The pin goes in to the left of the car, clear of it whichever way it stands. */
  const pinAside = ({ across }: Spot) => -unit * (across ? 1.55 : 1.3);

  return {
    lay,
    drive,
    dispose: () => {
      scene.traverse((thing) => {
        if (thing instanceof THREE.Mesh) {
          thing.geometry.dispose();
          (thing.material as THREE.Material).dispose();
        }
      });
      steps.dispose();
      pins = [];
      renderer.dispose();
    },
  };
};
