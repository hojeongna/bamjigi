import * as THREE from 'three';
import { Engine } from './engine.js';
import { World } from './world.js';
import * as act1 from './shots1.js';
import * as act2 from './shots2.js';
import * as act2b from './shots3.js';
import * as act3 from './shots4.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
try {
  const W = Number(q.get('w') ?? 1920), H = Math.round(W * 9 / 16);
  const SS = Number(q.get('ss') ?? 1.5);
  await document.fonts.load("700 40px 'Nanum Myeongjo'", '보리');
  await document.fonts.load("bold 40px 'Nanum Pen Script'", '보리랑 나');
  const timeline = await (await fetch('./timeline.json')).json();
  const engine = new Engine(canvas, W, H, SS);
  const world = new World(W, H);
  const shots = { ...act1, ...act2, ...act2b, ...act3 };
  const FPS = timeline.fps;
  const ev = timeline.events;

  const renderTime = (t, frame) => {
    const f = frame ?? Math.round(t * FPS);
    const shot = timeline.shots.find(([, a, b]) => f >= a && f < b) ?? timeline.shots[timeline.shots.length - 1];
    const [name, a, b] = shot;
    if (!shots[name]) throw new Error('no shot ' + name);
    world.reset();
    world.titles.begin();
    world.fx.reset(world.cam);
    const lt = t - a / FPS;
    const p = shots[name](world, { t, lt, u: lt / ((b - a) / FPS), f, ev, start: a / FPS, dur: (b - a) / FPS });
    world.fx.commit();
    p.text = world.titles.end();
    p.frame = f;
    p.inkSeed = Math.floor(f / 3) * 0.13;
    engine.render(world.scene, world.fx.scene, world.cam, p);
  };
  window.TIMELINE = timeline;
  window.renderFrame = (f) => { renderTime(f / FPS, f); return canvas.toDataURL('image/jpeg', 0.97); };
  window.snap = (v) => { renderTime(Number(v)); return canvas.toDataURL('image/jpeg', 0.93); };
  window.world = world;
  window.FILM_READY = true;
} catch (e) {
  console.error(e.stack || e.message);
  window.FILM_ERROR = String(e.stack || e);
}
