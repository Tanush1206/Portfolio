import * as THREE from 'three';
import { clamp, ease, smooth, whileSeen } from '../fx/whileSeen';
import { R, ground, height } from './ground';
import { CUT, bubble, colour, fronts, ink, loadModels, paint } from './kit';
import type { Side } from './kit';
// Through the bundler, so that a new world never meets the last one's code.
import modelsUrl from './world.bin?url';
import { PLACES } from './places';

/** Where in the world he rides, and how far a full bubble reaches. */
const LANE = -0.35;
const FULL = 78;
/** Of the bike's wheels: how big, and how far ahead of and behind him. */
const WHEEL = 0.44;
const FRONT = 1.2;
const REAR = -0.92;
/** Degrees round the planet of the first place, and of whoever is in the way. */
const FIRST = 21;
const IN_THE_WAY = 78;

const rad = THREE.MathUtils.degToRad;

export interface World {
  setMoon: (moon: boolean) => void;
  /** Floods it with colour, or draws all the colour back into the bike. */
  setColour: (on: boolean) => void;
  honk: () => void;
  /** Somebody stamps on the kick-starter. */
  kick: () => void;
  linger: (on: boolean) => void;
  stop: () => void;
}

export const createWorld = async ({
  canvas,
  host,
  links,
  horn,
  still,
  onRide,
}: {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  /** One per place, kept over its sign. */
  links: HTMLElement[];
  /** Kept over the bike. */
  horn: HTMLElement;
  /** Draw one picture and leave it there. */
  still: boolean;
  /** Every frame: his speed, how hard he is pulling, and how far into space he is, 0 to 1. */
  onRide: (speed: number, pull: number, space: number) => void;
}): Promise<World> => {
  const models = await loadModels(modelsUrl);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 1, 90);
  const paints = ([0, 1, 2] as Side[]).map((side) => paint(side));
  const inks = ([0, 1, 2] as Side[]).map((side) => ink(side));
  const worlds: THREE.Object3D[][] = [[], [], []];

  /** One model, inked and painted. */
  const make = (name: string, side: Side = 0, line = true) => {
    const shape = models.get(name);
    if (!shape) throw new Error(`no model called ${name}`);
    const mesh = new THREE.Mesh(shape, paints[side]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (line) mesh.add(new THREE.Mesh(shape, inks[side]));
    worlds[side].push(mesh);
    return mesh;
  };

  // ── Light ──────────────────────────────────────────────────────────
  const sky = new THREE.HemisphereLight('#ffffff', '#cfe3a0', 1.55);
  const sun = new THREE.DirectionalLight('#fff4dc', 2.3);
  sun.position.set(-7, 15, 13);
  sun.target.position.set(1, 0, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 45 });
  sun.shadow.normalBias = 0.05;
  scene.add(sky, sun, sun.target);

  // ── Sky ────────────────────────────────────────────────────────────
  const air = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { ...fronts, u_time: { value: 0 }, u_shape: { value: 1 } },
    vertexShader: `varying vec3 v_world; varying vec2 v_at;
      void main() { v_at = uv; v_world = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(v_world, 1.); }`,
    fragmentShader: `${CUT}
      varying vec2 v_at;
      uniform float u_time; uniform float u_shape;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = (v_at - vec2(.5, .3)) * vec2(u_shape, 1.);
        float a = atan(p.y, p.x), far = length(p);
        float rays = step(.5, fract(a * 12. / 6.28318 + u_time * .012));
        vec3 day = mix(vec3(1., .93, .74), vec3(.42, .79, 1.), smoothstep(.02, .62, v_at.y));
        day += rays * .055 * smoothstep(.05, .3, far);
        vec3 night = mix(vec3(.36, .2, .62), vec3(.055, .035, .16), smoothstep(.1, .72, v_at.y));
        float swirl = sin(a * 3. + far * 9. - u_time * .06) * .5 + .5;
        night += vec3(.2, .06, .3) * swirl * smoothstep(.7, .1, far) * .55;
        vec2 grid = v_at * vec2(u_shape, 1.) * 46.;
        vec2 cell = floor(grid);
        float r = hash(cell);
        vec2 off = fract(grid) - .5 - (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .7;
        float spark = abs(off.x * off.y) * 60. + dot(off, off) * 10.;
        night += step(.86, r) * smoothstep(.5, .0, spark / (.35 + r * .5)) * (.65 + .35 * sin(u_time * (1. + r * 3.) + r * 40.));
        // Judged a little way behind him, so it turns with the ground below it.
        vec3 at = mix(cameraPosition, v_world, (cameraPosition.z + 7.) / (cameraPosition.z + 34.));
        float edge = bubbleEdge(at);
        vec3 c = edge < 0. ? night : day;
        c = mix(c, vec3(1., .86, .45), smoothstep(.6, 0., abs(edge)) * step(.02, u_reach));
        gl_FragColor = vec4(wash(pow(c, vec3(2.2)), at), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), air);
  backdrop.position.z = -34;
  backdrop.renderOrder = -1;
  scene.add(backdrop);

  // ── The planet, and everything standing on it ──────────────────────
  const planet = new THREE.Group();
  planet.position.y = -R;
  scene.add(planet);
  ([1, 2] as Side[]).forEach((side) => {
    const mesh = new THREE.Mesh(ground(side === 2), paint(side));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    worlds[side].push(mesh);
    planet.add(mesh);
  });

  /** Stands `thing` on the ground, `degrees` ahead of where he starts. */
  const stand = <T extends THREE.Object3D>(thing: T, degrees: number, z: number, size = 1, turn = 0, moon = false) => {
    const arm = new THREE.Group();
    arm.rotation.z = -rad(degrees);
    thing.position.set(0, R + height(rad(degrees), z, moon) - 0.03, z);
    thing.scale.setScalar(size);
    thing.rotation.y = rad(turn);
    arm.add(thing);
    planet.add(arm);
    return thing;
  };

  const stops = PLACES.map(({ board, delhi, moon }, index) => {
    const at = FIRST + index * 60;
    stand(make(delhi, 1), at + 9, -4.1, 1, -4);
    stand(make(moon, 2), at + 9, -4.1, 1, -6, true);
    const sign = stand(make(board), at - 6.5, -2.75, 1.02, 5);
    return { at: at + 3, sign, bounce: { size: 1, speed: 0 }, hot: false };
  });
  let beam: THREE.Object3D | null = null;
  {
    const glow = new THREE.Mesh(models.get('m_beam'), paint(2, { transparent: true, opacity: 0.4, depthWrite: false }));
    worlds[2].push(glow);
    beam = stand(glow, FIRST + 5 * 60 + 9, -4.1, 1, 0, true);
  }

  // Trees, lamps and the rest, between the places rather than on them.
  const chance = (n: number) => {
    const v = Math.sin(n * 91.17 + 4.3) * 43758.5;
    return v - Math.floor(v);
  };
  for (let index = 0; index < 60; index += 1) {
    const at = index * 6 + chance(index) * 3;
    const near = (((at - FIRST - 3) % 60) + 60) % 60;
    const busy = near < 21 || near > 45;
    const kind = ['d_tree', 'd_gulmohar', 'd_ashoka', 'd_tree', 'd_ashoka'][Math.floor(chance(index + 50) * 5)];
    if (!busy) {
      stand(make(kind, 1), at, -3 - chance(index + 9) * 1.6, 0.85 + chance(index + 20) * 0.45, chance(index) * 360);
      if (index % 2 === 0) stand(make(index % 4 === 0 ? 'm_plant' : 'm_rock', 2), at, -2.9 - chance(index + 9), 1 + chance(index + 3) * 0.7, chance(index) * 360, true);
      else stand(make('m_crater', 2), at, -3.4, 0.7 + chance(index + 5) * 0.5, 0, true);
    }
    // A second row up on the hills.
    if (index % 2 === 1) {
      stand(make(kind, 1), at + 2, -7 - chance(index + 70) * 1.2, 1.1 + chance(index + 30) * 0.4, chance(index + 1) * 360);
      stand(make(index % 4 === 1 ? 'm_rock' : 'm_crater', 2), at + 2, -6.4, 1.3, chance(index) * 360, true);
    }
    // Low things only on this side, so he is never hidden.
    if (index % 3 === 0) {
      stand(make('d_bush', 1), at, 2.35 + chance(index + 12) * 0.5, 0.62, chance(index) * 360);
      stand(make(index % 2 ? 'm_plant' : 'm_rock', 2), at, 2.5, 0.55, chance(index) * 360, true);
    }
  }
  PLACES.forEach((_, index) => [21, 38].forEach((past) => stand(make('d_lamp', 1), FIRST + 3 + index * 60 + past, -1.98, 1, 180)));
  stand(make('d_stone', 1), 7, 1.95, 0.9, -8);
  [44, 164, 284].forEach((at) => stand(make('d_minar', 1), at, -6.6));
  [104, 224].forEach((at) => stand(make('d_lotus', 1), at, -7, 1.2));
  const dog = stand(make('m_dog'), FIRST + 3 * 60 - 3, -1.95, 1, -70);

  // Something is always standing in the road.
  const cow = new THREE.Group();
  const cowHead = make('cowhead', 1);
  cowHead.position.set(0.5, 1.4, 0);
  cow.add(make('cow', 1), cowHead);
  stand(cow, IN_THE_WAY, LANE, 0.78, 200);
  const alien = stand(make('alien', 2), IN_THE_WAY, LANE, 1.15, -120, true);

  // ── The bike ───────────────────────────────────────────────────────
  const ride = new THREE.Group();
  const body = new THREE.Group();
  ride.position.z = LANE;
  ride.add(body);
  scene.add(ride);
  const put = <T extends THREE.Object3D>(thing: T, x: number, y: number, z: number, size = 1) => {
    thing.position.set(x, y, z);
    thing.scale.setScalar(size);
    body.add(thing);
    return thing;
  };
  put(make('bike'), 0, 0, 0);
  put(make('driver'), 0, 0, 0);
  const wheels = [FRONT, REAR].map((x) => put(make('wheel'), x, WHEEL, 0));
  const charm = put(make('charm'), 1.06, 0.95, 0.2, 1.1);
  const robot = put(make('robot'), -0.66, 1.01, 0.04, 0.78);
  const wave = make('wave');
  wave.position.set(0, 0.42, 0.26);
  robot.add(wave);
  const jets = put(make('jets', 2), 0, 0, 0);
  const flames = [0.5, -0.5].map((z) => {
    const flame = new THREE.Mesh(models.get('flame'), new THREE.MeshBasicMaterial({ vertexColors: true }));
    flame.position.set(-1.2, 0.34, z);
    jets.add(flame);
    return flame;
  });

  const head = new THREE.Group();
  head.rotation.order = 'YZX';
  const pupils = make('pupils', 0, false);
  const lids = make('lids', 0, false);
  head.add(make('head'), make('eyes', 0, false), pupils, lids);
  put(head, 0.1, 1.46, 0, 1.04);
  // His own curls would put blotches on his face.
  head.traverse((part) => (part.receiveShadow = false));
  const glass = new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.2, depthWrite: false });
  const rim = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const fishbowl = (size: number) => {
    const bowl = new THREE.Group();
    const shine = new THREE.Mesh(new THREE.TorusGeometry(size * 0.8, size * 0.035, 6, 14, 1), rim);
    shine.position.set(-size * 0.12, size * 0.12, size * 0.5);
    shine.rotation.z = 1.75;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(size * 0.55, size * 0.1, 8, 24), rim);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -size * 0.82;
    bowl.add(new THREE.Mesh(new THREE.SphereGeometry(size, 28, 18), glass), shine, collar);
    return bowl;
  };
  const helmet = put(fishbowl(0.56), 0.1, 1.98, 0);
  const dogBowl = fishbowl(0.36);
  dogBowl.position.set(0.4, 0.86, 0);
  dog.add(dogBowl);

  // ── Up in the air ──────────────────────────────────────────────────
  const float = <T extends THREE.Object3D>(thing: T, x: number, y: number, z: number, size = 1) => {
    thing.position.set(x, y, z);
    thing.scale.setScalar(size);
    scene.add(thing);
    return thing;
  };
  const shine = float(make('d_sun', 1), 0, 0, -20, 1.5);
  const clouds = [0, 1, 2, 3, 4].map((n) => float(make('d_cloud', 1), n * 9 - 18, 6.2 + chance(n) * 3.6, -12 - chance(n + 4) * 6, 0.9 + chance(n + 8) * 0.8));
  const kites = [0, 1, 2].map((n) => float(make('d_kite', 1), 0, 0, -3.5 - n, 1.05 - n * 0.12));
  const birds = [0, 1, 2].map((n) => {
    const bird = float(make('d_bird', 1), 0, 0, -8, 1.5);
    const wings = [1, -1].map((s) => {
      const wing = make('d_wing', 1, false);
      wing.scale.z = -s;
      bird.add(wing);
      return wing;
    });
    return { bird, wings, late: n * 1.3 };
  });
  const earth = float(make('m_earth', 2), 0, 0, -20, 2.5);
  const ringed = float(make('m_ringed', 2), 0, 0, -22, 1.5);
  const probes = [0, 1].map(() => float(make('m_sat', 2), 0, 0, -9, 1.1));
  const drifter = new THREE.Group();
  const drifterHead = make('cowhead', 2);
  drifterHead.position.set(0.5, 1.4, 0);
  const cowBowl = fishbowl(0.62);
  cowBowl.position.set(0.66, 1.6, 0);
  drifter.add(make('cow', 2), drifterHead, cowBowl);
  float(drifter, 0, 0, -4, 0.85);
  [helmet, dogBowl, drifter].forEach((thing) => worlds[2].push(thing));

  // His name, six letters that bob about and shy away from the pointer.
  const letters = [0, 1, 2, 3, 4, 5].map((n) => {
    const mesh = float(make(`n${n}`), 0, 30, -7.4);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox as THREE.Box3;
    return { mesh, wide: box.max.x - box.min.x, home: new THREE.Vector2(), x: 0, y: 14 + n * 2.4, vx: 0, vy: 0, spin: 0, vs: 0 };
  });

  // Puffs from the exhaust.
  const puffShape = new THREE.IcosahedronGeometry(0.16, 1);
  const puffs = Array.from({ length: 16 }, () => {
    const puff = new THREE.Mesh(puffShape, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
    puff.visible = false;
    scene.add(puff);
    return { puff, age: 9, x: 0, y: 0, vx: 0, vy: 0 };
  });

  // ── Fit it to the screen ───────────────────────────────────────────
  const view = { width: 1, height: 1, wide: true };
  const fit = () => {
    const width = host.clientWidth;
    const tall = host.clientHeight;
    const aspect = width / tall;
    view.width = width;
    view.height = tall;
    view.wide = aspect > 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, tall, false);
    colour.dot.value = 5.5 * renderer.getPixelRatio();
    // Never closer than the bike and one sign, however thin the screen.
    const away = Math.max(14.4, 8.2 / (2 * Math.tan(rad(16.5)) * aspect));
    camera.aspect = aspect;
    // A tall screen has sky to spare, so there the road sits a fifth of the way up.
    const middle = view.wide ? 2.55 : 0.6 * away * Math.tan(rad(16.5));
    /** The height that is `share` of the screen above its middle, `back` behind the bike. */
    const above = (share: number, back: number) => middle + share * 2 * (away + back) * Math.tan(rad(16.5));
    camera.position.set(view.wide ? 2.1 : 0.9, middle + (view.wide ? 0.95 : 0.3), away);
    camera.lookAt(view.wide ? 2.1 : 0.9, middle, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const deep = away + 34;
    const high = 2 * deep * Math.tan(rad(16.5)) * 1.12;
    backdrop.scale.set(high * aspect, high, 1);
    backdrop.position.set(camera.position.x, camera.position.y - deep * (view.wide ? 0.061 : 0.01), -34);
    air.uniforms.u_shape.value = aspect;

    // Room for the name at its own depth. It stays in one piece, however thin.
    const reach = 2 * (away + 7.4) * Math.tan(rad(16.5));
    const span = reach * aspect;
    const GAP = 0.26;
    const long = letters.reduce((sum, { wide }) => sum + wide + GAP, -GAP);
    const size = Math.min((span * (view.wide ? 0.7 : 0.88)) / long, 1.75);
    const top = view.wide ? 6 : above(0.24, 7.4);
    let x = camera.position.x - (long * size) / 2;
    letters.forEach(({ mesh, home, wide }) => {
      home.set(x + (wide * size) / 2, top);
      x += (wide + GAP) * size;
      mesh.scale.setScalar(size);
    });
    const right = camera.position.x + span * 0.5;
    const left = camera.position.x - span * 0.5;
    shine.position.set(right + (view.wide ? 0.6 : -1), view.wide ? 7.2 : above(0.375, 20), -20);
    earth.position.set(right + (view.wide ? 0.2 : -0.6), view.wide ? 2.6 : above(0.064, 20), -20);
    ringed.position.set(left - (view.wide ? 1.2 : -1.4), view.wide ? 6.6 : above(0.39, 22), -22);
  };
  const shape = new ResizeObserver(() => {
    fit();
    if (still) draw(0);
  });

  // ── Driving ────────────────────────────────────────────────────────
  const pointer = { x: 0.1, y: 0.1, moved: -99 };
  const reachOut = new THREE.Vector3();
  let clock = 0;
  let turned = 0;
  let speed = 0;
  let push = 0;
  /** Seconds since anybody last pushed. */
  let idle = 0;
  let lingering = false;
  let moonWanted = false;
  let bubbleAt = 0;
  let colourWanted = true;
  let colourAt = 0;
  /** Seconds the page is left in black and white before the colour comes. */
  let inked = 1.1;
  let hop = 0;
  let hopSpeed = 0;
  let squash = 0;
  let squashSpeed = 0;
  let nextPuff = 0;
  let blink = 2;
  let charmAngle = 0;
  let charmSpeed = 0;
  const look = { yaw: -1, tilt: 0 };
  const keys = new Set<string>();

  const jump = (force = 7.4) => {
    if (hop > 0.02) return;
    hopSpeed = force * (moonWanted ? 0.72 : 1);
    squashSpeed -= 3;
  };

  const cheer = () => {
    jump();
    letters.forEach((letter, n) => (letter.vy += 7 + (n % 2) * 3));
  };

  const project = new THREE.Vector3();
  const overlay = (node: HTMLElement, thing: THREE.Object3D, x: number, y: number, wide: number, tall: number) => {
    project.set(x, y, 0);
    thing.localToWorld(project);
    const upright = project.y > -2.2;
    project.project(camera);
    const px = ((project.x + 1) / 2) * view.width;
    const py = ((1 - project.y) / 2) * view.height;
    const unit = view.height / (2 * Math.tan(rad(16.5)) * (camera.position.z + 2));
    const shown = upright && px > -20 && px < view.width + 20;
    node.style.visibility = shown ? 'visible' : 'hidden';
    if (!shown) return;
    node.style.width = `${wide * unit}px`;
    node.style.height = `${tall * unit}px`;
    node.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
  };

  const draw = (dt: number) => {
    clock += dt;
    // The bubble, quick at the end because it has further to go.
    if (still) bubbleAt = moonWanted ? 1 : 0;
    else bubbleAt = clamp(bubbleAt + ((moonWanted ? 1 : -1) * dt) / 1.7);
    bubble.reach.value = bubbleAt ** 2.6 * FULL;
    bubble.centre.value.set(0, 1.1 + hop, LANE);
    // It comes at leisure and goes in a hurry, since somebody is waiting.
    if (still) colourAt = 1;
    else if (inked > 0) {
      inked -= dt;
      if (inked <= 0 && colourWanted) cheer();
    } else colourAt = clamp(colourAt + (colourWanted ? dt / 1.5 : -dt / 0.8));
    colour.reach.value = colourAt ** 2.6 * FULL;
    const lunar = smooth(clamp(bubbleAt * 2.4));
    const both = bubbleAt > 0 && bubbleAt < 1;
    worlds[1].forEach((thing) => (thing.visible = bubbleAt < 1));
    worlds[2].forEach((thing) => (thing.visible = bubbleAt > 0));
    [1, 2].forEach((side) => worlds[side].forEach((thing) => (thing.castShadow = side === (bubbleAt > 0.62 ? 2 : 1) && !both)));
    [helmet, dogBowl].forEach((thing) => {
      thing.scale.setScalar(Math.max(lunar, 0.001));
      thing.visible = lunar > 0.01;
    });
    cowBowl.visible = bubbleAt > 0.55;
    drifter.visible = bubbleAt > 0.55;
    sky.color.set('#ffffff').lerp(tint.set('#b9b0ff'), lunar);
    sky.groundColor.set('#cfe3a0').lerp(tint.set('#5a4a9a'), lunar);
    sun.color.set('#fff4dc').lerp(tint.set('#e8e2ff'), lunar);

    // Pushes fade, and he goes back to pottering along.
    const pedal = (keys.has('ArrowRight') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('ArrowDown') ? 1 : 0);
    push += pedal * dt * 16;
    idle = pedal === 0 ? idle + dt : 0;
    // With the pointer on a sign he pulls up, so that it can be read and clicked.
    const braking = lingering && idle > 0.18;
    push = clamp(push * Math.exp(-dt / (braking ? 0.05 : 0.75)), -9, 9);
    const cruise = still || braking ? 0 : moonWanted ? 1.05 : 1.5;
    const before = speed;
    speed += (cruise + push - speed) * ease(dt, braking ? 0.09 : 0.16);
    turned += (speed * dt) / R;
    planet.rotation.z = turned;
    const pull = dt > 0 ? (speed - before) / dt : 0;

    // Over whatever is standing in the road.
    const gap = ((((IN_THE_WAY - THREE.MathUtils.radToDeg(turned)) % 360) + 540) % 360) - 180;
    const lead = clamp(Math.abs(speed) * 0.42, 0.9, 3.4);
    if (Math.abs(speed) > 0.3 && gap * Math.sign(speed) > 0 && gap * Math.sign(speed) < (lead / R) * 57.3 + 4.5) jump(8.6);
    if (hop > 0 || hopSpeed > 0) {
      hopSpeed -= dt * (moonWanted ? 9 : 19);
      hop += hopSpeed * dt;
      if (hop <= 0) {
        squashSpeed += Math.min(-hopSpeed * 1.1, 8);
        hop = 0;
        hopSpeed = 0;
      }
    }
    // Off the ground there is nothing to hold the engine back.
    onRide(speed, pull + (hop > 0 ? 25 : 0), lunar);
    squashSpeed += (-squash * 210 - squashSpeed * 11) * dt;
    squash = clamp(squash + squashSpeed * dt, -0.28, 0.3);
    const rattle = still ? 0 : Math.sin(clock * 34) * 0.007 * clamp(Math.abs(speed), 0.4, 2) * (1 - lunar) + Math.sin(clock * 2.1) * 0.06 * lunar;
    ride.position.y = hop + rattle + lunar * 0.3;
    body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    // A hard push lifts the front wheel, and hard braking the back one.
    const lean = clamp(pull * 0.018, -0.14, 0.42) + clamp(hopSpeed * 0.035, -0.3, 0.3);
    body.rotation.z += (lean - body.rotation.z) * ease(dt, 0.09);
    // It turns about the wheel that stays down.
    body.position.y = Math.sin(body.rotation.z) * (body.rotation.z > 0 ? -REAR : -FRONT);
    body.rotation.x = Math.sin(clock * 1.3) * 0.035;
    wheels.forEach((wheel) => (wheel.rotation.z -= (speed * dt) / WHEEL));
    flames.forEach((flame, n) => flame.scale.set(clamp(0.5 + Math.abs(speed) * 0.26 + Math.sin(clock * 41 + n) * 0.14, 0.3, 2.4), 1, 1));

    charmSpeed += (-charmAngle * 46 - charmSpeed * 2.4 - pull * 0.35) * dt;
    charmAngle = clamp(charmAngle + charmSpeed * dt, -1.1, 1.1);
    charm.rotation.z = charmAngle;

    // He watches the pointer, or the road when nobody is there.
    const away = clock - pointer.moved > 4;
    const goalYaw = away ? -1.15 + Math.sin(clock * 0.6) * 0.3 : clamp(-1.4 + (pointer.x + 0.2) * 0.75, -2.1, -0.72);
    const goalTilt = away ? 0 : clamp((pointer.y + 0.25) * 0.5, -0.32, 0.5);
    look.yaw += (goalYaw - look.yaw) * ease(dt, 0.14);
    look.tilt += (goalTilt - look.tilt) * ease(dt, 0.14);
    head.rotation.set(0, look.yaw, look.tilt + Math.sin(clock * 3.1) * 0.015 - clamp(pull * 0.01, -0.2, 0.2));
    pupils.position.set(0, (goalTilt - look.tilt) * 0.07, -(goalYaw - look.yaw) * 0.05);
    blink -= dt;
    if (blink < -0.13) blink = 1.6 + Math.random() * 3;
    lids.visible = blink < 0 && !still;
    robot.rotation.z = Math.sin(clock * 2.3) * 0.05;
    robot.rotation.y = -0.85 + Math.sin(clock * 0.8) * 0.2;
    wave.rotation.x = Math.sin(clock * 7) * 0.4 * (Math.sin(clock * 0.9) > -0.2 ? 1 : 0.1);
    cowHead.rotation.z = clamp((8 - Math.abs(gap)) / 8) * 0.8 + Math.sin(clock * 1.4) * 0.08;
    alien.rotation.x = Math.sin(clock * 2.6) * 0.06;
    dog.rotation.z = Math.abs(Math.sin(clock * 5)) * 0.05;
    if (beam) beam.scale.set(1 + Math.sin(clock * 5) * 0.06, 1, 1 + Math.sin(clock * 5) * 0.06);

    // Sky traffic.
    const middle = camera.position.x;
    const half = (view.width / view.height) * 9 + 5;
    clouds.forEach((cloud, n) => {
      cloud.position.x -= dt * (0.25 + speed * 0.12) * (1 + n * 0.08);
      if (cloud.position.x < middle - half) cloud.position.x += half * 2;
      if (cloud.position.x > middle + half) cloud.position.x -= half * 2;
    });
    kites.forEach((kite, n) => {
      const t = clock * (0.7 + n * 0.13) + n * 2;
      kite.position.set(middle + [-6.2, 6.9, 4.3][n] * Math.min(view.width / view.height / 1.6, 1.2) + Math.sin(t) * 0.7, [3.9, 4.4, 3.3][n] + Math.sin(t * 1.7) * 0.4, kite.position.z);
      kite.rotation.z = Math.sin(t * 1.3) * 0.4;
    });
    birds.forEach(({ bird, wings, late }) => {
      const t = ((clock * 0.045 + late * 0.05) % 1) * 2 - 1;
      bird.position.set(middle + t * half * 1.2, 7.3 + late * 0.35 + Math.sin(clock + late) * 0.25, -8 - late);
      wings.forEach((wing, n) => (wing.rotation.x = Math.sin(clock * 11 + late * 3) * 0.7 * (n ? -1 : 1)));
    });
    shine.rotation.z = Math.sin(clock * 0.5) * 0.12;
    earth.rotation.z = Math.sin(clock * 0.4) * 0.1;
    ringed.rotation.y = clock * 0.2;
    probes.forEach((probe, n) => {
      const t = ((clock * 0.03 + n * 0.5) % 1) * 2 - 1;
      probe.position.set(middle - t * half * 1.2, 5.4 + n * 2.6 + t * 1.2, -9);
      probe.rotation.set(clock * 0.3, clock * 0.5 + n, 0.4);
    });
    drifter.position.set(middle + (view.wide ? 3.1 : 1.8) + Math.sin(clock * 0.31) * 0.7, (view.wide ? 3.5 : 6.2) + Math.sin(clock * 0.5) * 0.4, -3.4);
    drifter.rotation.set(0.2 + Math.sin(clock * 0.4) * 0.25, -0.5 + Math.sin(clock * 0.33) * 0.4, Math.sin(clock * 0.27) * 0.7);

    // The letters.
    reachOut.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position);
    const along = (-7.4 - camera.position.z) / reachOut.z;
    const hand = { x: camera.position.x + reachOut.x * along, y: camera.position.y + reachOut.y * along };
    letters.forEach((letter, n) => {
      const x = letter.home.x + letter.x;
      const y = letter.home.y + letter.y;
      if (still) letter.y = 0;
      const dx = x - hand.x;
      const dy = y - hand.y;
      const close = clamp(1 - Math.hypot(dx, dy) / 2.6) * (away ? 0 : 1);
      const d = Math.max(Math.hypot(dx, dy), 0.2);
      letter.vx += ((dx / d) * close * 70 - letter.x * 55 - letter.vx * 5.5) * dt;
      letter.vy += ((dy / d) * close * 70 - letter.y * 55 - letter.vy * 5.5) * dt;
      letter.vs += ((-dx * close) * 9 - letter.spin * 50 - letter.vs * 4.5) * dt;
      letter.x += letter.vx * dt;
      letter.y += letter.vy * dt;
      letter.spin += letter.vs * dt;
      letter.mesh.position.set(x, y + Math.sin(clock * 1.5 + n * 0.8) * 0.12, -7.4);
      letter.mesh.rotation.set(-0.06 + letter.vy * 0.012, 0.12 * Math.sin(clock * 0.7 + n) - letter.vx * 0.02, letter.spin + Math.sin(clock * 1.1 + n * 1.3) * 0.04);
    });

    nextPuff -= dt * clamp(Math.abs(speed), 0.5, 6);
    if (nextPuff < 0 && !still) {
      nextPuff = 0.55;
      const free = puffs.find(({ age }) => age > 1);
      if (free) Object.assign(free, { age: 0, x: -1.45, y: 0.3 + ride.position.y, vx: -0.7 - Math.max(speed, 0) * 0.55, vy: 0.5 + Math.random() * 0.5 });
    }
    puffs.forEach((one) => {
      one.age += dt * 1.15;
      one.puff.visible = one.age < 1;
      if (!one.puff.visible) return;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
      one.puff.position.set(one.x, one.y, LANE + 0.26);
      one.puff.scale.setScalar(0.5 + one.age * 1.9);
      one.puff.material.opacity = (1 - one.age) * 0.85;
    });

    scene.updateMatrixWorld();
    stops.forEach(({ sign, bounce, hot }, n) => {
      bounce.speed += ((hot ? 1.18 : 1.02) - bounce.size) * 260 * dt - bounce.speed * 9 * dt;
      bounce.size += bounce.speed * dt;
      sign.scale.setScalar(still ? 1.02 : bounce.size);
      overlay(links[n], sign, 0, 1.28, 2.3, 1.1);
    });
    overlay(horn, ride, 0.1, 1.15, 3.1, 2.4);

    air.uniforms.u_time.value = clock;
    renderer.render(scene, camera);
  };
  const tint = new THREE.Color();

  // ── Hands on it ────────────────────────────────────────────────────
  const quiet = new AbortController();
  const { signal } = quiet;
  let grabbed: number | null = null;
  const onMove = (event: PointerEvent) => {
    const box = host.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    pointer.moved = clock;
    if (grabbed === null) return;
    idle = 0;
    push = clamp(push - ((event.clientX - grabbed) / view.width) * 26, -9, 9);
    grabbed = event.clientX;
  };
  window.addEventListener('pointermove', onMove, { passive: true, signal });
  canvas.addEventListener('pointerdown', (event) => (grabbed = event.clientX), { signal });
  ['pointerup', 'pointercancel'].forEach((name) => window.addEventListener(name, () => (grabbed = null), { signal }));
  host.addEventListener('wheel', (event) => {
    idle = 0;
    push = clamp(push + clamp(event.deltaY + event.deltaX, -120, 120) * 0.022, -9, 9);
  }, { passive: true, signal });
  window.addEventListener('keydown', (event) => {
    if (event.key.startsWith('Arrow')) keys.add(event.key);
  }, { signal });
  window.addEventListener('keyup', (event) => keys.delete(event.key), { signal });
  window.addEventListener('blur', () => keys.clear(), { signal });
  links.forEach((link, n) => {
    ['pointerenter', 'focus'].forEach((name) => link.addEventListener(name, () => (stops[n].hot = true), { signal }));
    ['pointerleave', 'blur'].forEach((name) => link.addEventListener(name, () => (stops[n].hot = false), { signal }));
  });

  fit();
  // Compile everything both worlds need now, so the first change is smooth.
  bubble.reach.value = 6;
  renderer.compile(scene, camera);
  bubble.reach.value = 0;
  shape.observe(host);
  draw(0);
  const rest = still ? () => undefined : whileSeen(host, draw);

  return {
    setMoon: (moon) => {
      moonWanted = moon;
      if (still) draw(0);
      else jump(9);
    },
    setColour: (on) => (colourWanted = on),
    honk: cheer,
    kick: () => (squashSpeed += 4),
    linger: (on) => (lingering = on),
    stop: () => {
      quiet.abort();
      rest();
      shape.disconnect();
      scene.traverse((thing) => {
        if (thing instanceof THREE.Mesh) {
          thing.geometry.dispose();
          (Array.isArray(thing.material) ? thing.material : [thing.material]).forEach((m: THREE.Material) => m.dispose());
        }
      });
      renderer.dispose();
    },
  };
};
