// Selve kampen. Kører kun på serveren. Den spørger hver bot, hvad den vil, og bestemmer selv, hvad der sker.
import { RULES, WEAPONS, MOVES, ABILITIES, ZONE, LOOT } from '../rules.js';
import { random } from './random.js';
import { makeMap } from './map.js';
import { World, hitRound, scattered, spawnsOf } from './world.js';
import { readOrder } from './order.js';
import { selfView, worldView, mapView, gap } from './view.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  OPS = ABILITIES;

export class Game {
  // entries: [{ spec, brain }]. brain har start() og think()
  constructor(entries, seed, map = 'arena') {
    this.seed = seed >>> 0;
    this.born = performance.now();
    this.rnd = random(this.seed ^ 0x5eed);
    this.map = makeMap(map);
    this.world = new World(this.map);
    this.time = 0;
    this.ticks = 0;
    this.ids = 1;
    this.events = [];
    this.shots = [];
    this.loot = [];
    this.smokes = [];
    this.decoys = [];
    this.result = null;
    this.out = [];
    const tags = entries.map((_, i) => 100 + i * 7 + Math.floor(this.rnd() * 7)).sort(() => this.rnd() - 0.5);
    this.bots = entries.map((e, i) => ({
      id: i,
      tag: tags[i], // andre bots ser kun dette nummer, aldrig navn eller ejer
      spec: e.spec,
      brain: e.brain,
      pilot: null,
      move: MOVES[e.spec.move],
      x: 0,
      z: 0,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      angle: this.rnd() * Math.PI * 2,
      hp: RULES.hp,
      alive: true,
      ground: true,
      weapons: [{ id: 'pistol', ammo: WEAPONS.pistol.mag, reserve: Infinity }],
      cur: 0,
      medkits: 0,
      next: 0,
      shotAt: -9,
      reloadAt: 0,
      healAt: 0,
      cool: Object.fromEntries(e.spec.abilities.filter((a) => OPS[a].spawns).map((a) => [a, RULES.fallTime + RULES.spawn.wait])),
      still: 0, // så mange sekunder har den været på samme sted
      spot: null,
      dashUntil: 0,
      repairUntil: 0,
      sayAt: -9,
      kills: 0,
      dealt: 0,
      place: 0,
      last: null,
      order: null,
      sounds: [],
      hits: [],
      radar: [],
    }));
    this.alive = this.bots.length;
    this.zone = { x: 0, z: 0, r: this.map.far + 4, ox: 0, oz: 0, or: this.map.far + 4, nx: 0, nz: 0, nr: 0, stage: 0, closing: false, at: 0 };
    this.nextZone();
    this.scatter();
    const mv = mapView(this.map);
    for (const b of this.bots)
      b.brain.host = {
        path: (x, z) => this.route(b, x, z),
        see: (x, z) => this.world.sees(b.x, b.z, x, z),
      };
    // pladserne er de samme i hver runde, men det er tilfældigt, hvem der får hvilken
    const free = spawnsOf(this.world, this.bots.length);
    for (const b of this.bots) Object.assign(b, free.splice(Math.floor(this.rnd() * free.length), 1)[0]);
    for (const b of this.bots) b.brain.start(selfView(this, b), mv);
  }
  say(k, o) {
    this.events.push({ k, t: Math.round(this.time * 1000) / 1000, ...o });
  }
  scatter() {
    const bag = Object.entries(LOOT).flatMap(([k, c]) => Array(c).fill(k));
    for (const s of scattered(this.world, this.rnd, this.map.loot, RULES.apart)) this.put(this.rnd.pick(bag), s.x, s.z);
  }
  put(what, x, z, ammo, reserve) {
    const w = WEAPONS[what];
    [x, z] = this.world.freePoint(x, z);
    const l = { id: this.ids++, what, x, z, ammo: ammo ?? w?.mag, reserve: reserve ?? (w ? w.mag * 2 : 0) };
    this.loot.push(l);
    this.say('loot', { l: [l.id, what, +x.toFixed(2), +z.toFixed(2)] });
  }
  nextZone() {
    const z = this.zone,
      s = ZONE[z.stage],
      r = s.size,
      a = this.rnd() * Math.PI * 2,
      l = Math.sqrt(this.rnd()) * Math.max(0, Math.min(z.r - r, this.map.R - r) * 0.9);
    Object.assign(z, { ox: z.x, oz: z.z, or: z.r, nx: z.x + Math.cos(a) * l, nz: z.z + Math.sin(a) * l, nr: r, closing: false, at: this.time + s.wait });
    if (!z.stage) z.at += RULES.fallTime;
  }
  moveZone() {
    const z = this.zone,
      s = ZONE[z.stage];
    if (z.closing) {
      const k = Math.min(1, 1 - (z.at - this.time) / s.close);
      z.x = z.ox + (z.nx - z.ox) * k;
      z.z = z.oz + (z.nz - z.oz) * k;
      z.r = z.or + (z.nr - z.or) * k;
      if (k >= 1 && z.stage < ZONE.length - 1) {
        z.stage++;
        this.nextZone();
      }
    } else if (this.time >= z.at) {
      z.closing = true;
      z.at = this.time + s.close;
      this.say('zone', {});
    }
  }
  // næste punkt på vejen derhen. Ruten bliver gemt, så den ikke skal regnes ud hele tiden
  route(b, x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    [x, z] = this.world.within(x, z, this.map.R - 1);
    let p = b.path;
    if (!p || Math.hypot(p.x - x, p.z - z) > 1.5 || this.time > p.until) {
      if (p && p.made === this.ticks) return null; // én ny rute pr. tur
      p = b.path = { x, z, L: this.world.path(b.x, b.z, x, z), until: this.time + 1.2, made: this.ticks };
    }
    while (p.L.length > 1 && (Math.hypot(p.L[0][0] - b.x, p.L[0][1] - b.z) < 0.6 || this.world.walk(b.x, b.z, ...p.L[1]))) p.L.shift();
    return p.L[0] || null;
  }

  step() {
    const dt = RULES.tick;
    // en kamp kører kun i normal fart. Man må ikke simulere kampe for at kende udfaldet, se AGENTS.md
    if (this.time > (performance.now() - this.born) / 1000 + 1) throw new Error('Simulering er ikke tilladt. Vil du kende udfaldet, så mød op til kampen ligesom alle andre. Se AGENTS.md');
    this.time += dt;
    this.ticks++;
    if (this.time < RULES.fallTime) return;
    const live = this.bots.filter((b) => b.alive);
    if (this.ticks % RULES.think === 0) {
      // alle ser det samme øjeblik, før nogen får lov at handle
      const seen = live.map((b) => [b, selfView(this, b), worldView(this, b)]);
      // styrer ejeren selv, kommer ønskerne fra ejeren i stedet for koden. De går gennem den samme kontrol
      for (const [b, me, world] of seen) b.order = readOrder(b.pilot ? b.pilot() : b.brain.think(me, world), b);
    }
    this.moveZone();
    for (const b of live) if (b.order) this.act(b, b.order, dt);
    this.apart(live);
    for (const b of live) this.cage(b);
    for (const b of live) this.camping(b);
    this.fly(dt);
    this.things(dt);
    const z = this.zone;
    // stormen tager et helt antal HP én gang i sekundet
    if (this.ticks % Math.round(1 / dt) === 0) for (const b of live) if (Math.hypot(b.x - z.x, b.z - z.z) > z.r) this.hurt(b, null, ZONE[z.stage].damage, 'storm');
    this.bury(live);
  }

  // ingen må blive det samme sted for længe
  camping(b) {
    const c = RULES.camp;
    if (this.zone.r <= c.ring || !b.spot || dist(b, b.spot) > c.r) b.spot = { x: b.x, z: b.z, at: this.time };
    b.still = this.time - b.spot.at;
    if (b.still >= c.time && this.ticks % Math.round(1 / RULES.tick) === 0) this.hurt(b, null, c.damage, 'camp');
  }

  act(b, o, dt) {
    const t = this.time,
      m = b.move,
      d = gap(b.angle, o.aim),
      top = RULES.turn * dt;
    b.angle += Math.max(-top, Math.min(top, d));
    b.angle = Math.atan2(Math.sin(b.angle), Math.cos(b.angle));

    if (o.weapon && o.weapon !== b.weapons[b.cur].id) {
      const i = b.weapons.findIndex((w) => w.id === o.weapon);
      if (i >= 0) {
        b.cur = i;
        b.reloadAt = 0;
        b.next = Math.max(b.next, t + 0.35);
      }
    }
    if (o.use) this.use(b, o);
    if (o.take) this.take(b);
    this.firearm(b, o);

    // førstehjælp
    if (o.heal && b.medkits && b.hp < RULES.hp && !b.healAt) b.healAt = t + RULES.medkit.time;
    if (!o.heal) b.healAt = 0;
    if (b.healAt && t >= b.healAt) {
      b.medkits--;
      b.hp = Math.min(RULES.hp, b.hp + RULES.medkit.heal);
      b.healAt = 0;
      this.say('heal', { b: b.id });
    }

    // bevægelse
    const l = Math.hypot(o.mx, o.mz);
    let v = l > 0.05 && Math.abs(gap(b.angle, Math.atan2(o.mz, o.mx))) > 1.1 ? m.side : m.speed;
    if (!b.ground && m.air) v = m.air;
    if (b.healAt) v = RULES.medkit.speed;
    if (t < b.repairUntil) {
      if (l > 0.05) b.repairUntil = 0;
      else if (t >= b.repairNext) {
        b.repairNext += 1;
        b.hp = Math.min(RULES.hp, b.hp + OPS.repair.heal);
      }
    }
    if (t < b.dashUntil) {
      b.vx = b.dash[0] * OPS.dash.speed;
      b.vz = b.dash[1] * OPS.dash.speed;
    } else {
      const k = 1 - Math.exp(-m.grip * dt * (b.ground ? 1 : 0.5));
      b.vx += (o.mx * v - b.vx) * k;
      b.vz += (o.mz * v - b.vz) * k;
    }
    if (o.jump && b.ground && m.jump && !b.healAt) {
      b.vy = m.jump;
      b.ground = false;
    }
    const steps = Math.ceil((Math.hypot(b.vx, b.vz) * dt) / 0.3) || 1;
    let floor = 0;
    b.vy -= 16 * dt;
    b.y += b.vy * dt;
    if (m.float && b.y < m.float) b.y = m.float;
    for (let i = 0; i < steps; i++) {
      b.x += (b.vx * dt) / steps;
      b.z += (b.vz * dt) / steps;
      floor = this.world.push(b);
    }
    floor = Math.max(floor, m.float || 0);
    if (b.y <= floor) {
      b.y = floor;
      b.vy = 0;
      b.ground = true;
    } else if (b.y > floor + 0.05) b.ground = false;
    if (o.say && t - b.sayAt > 3) {
      b.sayAt = t;
      this.say('say', { b: b.id, s: o.say });
    }
  }

  firearm(b, o) {
    const t = this.time,
      q = b.weapons[b.cur],
      w = WEAPONS[q.id];
    if (b.reloadAt && t >= b.reloadAt) {
      const n = Math.min(w.mag - q.ammo, q.reserve);
      q.ammo += n;
      q.reserve -= n;
      b.reloadAt = 0;
    }
    if (!b.reloadAt && q.ammo < w.mag && q.reserve > 0 && (o.reload || !q.ammo)) {
      b.reloadAt = t + w.reload;
      this.say('reload', { b: b.id });
    }
    if (!o.fire || b.reloadAt || b.healAt || !q.ammo || t < b.next) return;
    b.next = Math.max(b.next + 1 / w.rate, t + 1 / w.rate - RULES.tick);
    q.ammo--;
    b.shotAt = t;
    b.repairUntil = 0;
    const L = [];
    for (let i = 0; i < w.pellets; i++) {
      const a = b.angle + (this.rnd() + this.rnd() - 1) * w.spread,
        s = { id: this.ids++, by: b, w, wid: q.id, x: b.x, z: b.z, dx: Math.cos(a), dz: Math.sin(a), left: w.range };
      this.shots.push(s);
      L.push([s.id, Math.round(a * 1000) / 1000]);
    }
    this.say('shot', { b: b.id, w: q.id, x: +b.x.toFixed(2), z: +b.z.toFixed(2), y: +b.y.toFixed(2), L });
    this.noise(b, 'shot', q.id);
  }
  // skud kan høres, men kun retning og cirka afstand
  noise(b, kind, what) {
    for (const e of this.bots) {
      const l = dist(e, b);
      if (e === b || !e.alive || l > RULES.hear || e.sounds.length > 7) continue;
      e.sounds.push({
        kind,
        weapon: what,
        angle: +(Math.atan2(b.z - e.z, b.x - e.x) + (this.rnd() - 0.5) * 0.3).toFixed(2),
        distance: Math.round((l * (0.8 + this.rnd() * 0.4)) / 5) * 5,
      });
    }
  }

  take(b) {
    let l = null,
      best = RULES.reach;
    for (const q of this.loot) {
      const d = dist(q, b);
      if (d < best && this.useful(b, q)) {
        best = d;
        l = q;
      }
    }
    if (!l) return;
    if (l.what === 'medkit') b.medkits++;
    else if (l.what === 'ammo') {
      for (const w of b.weapons) if (w.reserve !== Infinity) w.reserve = Math.min(WEAPONS[w.id].reserve, w.reserve + WEAPONS[w.id].mag * 2);
    } else {
      const have = b.weapons.find((w) => w.id === l.what);
      if (have) have.reserve = Math.min(WEAPONS[l.what].reserve, have.reserve + l.ammo + l.reserve);
      else {
        const w = { id: l.what, ammo: l.ammo, reserve: l.reserve };
        if (b.weapons.length <= RULES.slots) {
          b.weapons.push(w);
          b.cur = b.weapons.length - 1;
        } else {
          const i = b.cur || 1,
            old = b.weapons[i];
          b.weapons[i] = w;
          b.cur = i;
          this.put(old.id, b.x, b.z, old.ammo, old.reserve);
        }
        b.reloadAt = 0;
        b.next = Math.max(b.next, this.time + 0.35);
      }
    }
    this.loot.splice(this.loot.indexOf(l), 1);
    this.say('take', { b: b.id, l: l.id, w: l.what });
  }
  useful(b, l) {
    if (l.what === 'medkit') return b.medkits < RULES.medkit.max;
    if (l.what === 'ammo') return b.weapons.some((w) => w.reserve < WEAPONS[w.id].reserve);
    const have = b.weapons.find((w) => w.id === l.what);
    return !have || have.reserve < WEAPONS[l.what].reserve;
  }

  use(b, o) {
    const { id, x, z } = o.use,
      a = OPS[id],
      t = this.time;
    if (t < (b.cool[id] || 0)) return;
    const there = x !== null && z !== null && Math.hypot(x - b.x, z - b.z) > 0.1,
      l = Math.hypot(o.mx, o.mz),
      dir = there ? Math.atan2(z - b.z, x - b.x) : l > 0.05 ? Math.atan2(o.mz, o.mx) : b.angle,
      e = { b: b.id, a: id };
    if (id === 'dash') {
      b.dashUntil = t + a.time;
      b.dash = [Math.cos(dir), Math.sin(dir)];
    } else if (id === 'blink') {
      // går skridt for skridt og stopper ved den første væg
      const far = there ? Math.min(a.r, Math.hypot(x - b.x, z - b.z)) : a.r;
      let to = null;
      for (let r = 0.25; r <= far; r += 0.25) {
        const px = b.x + Math.cos(dir) * r,
          pz = b.z + Math.sin(dir) * r;
        if (this.world.touches(px, pz)) break;
        if (r >= 1 && !this.world.blocked(px, pz)) to = [px, pz];
      }
      if (!to) return;
      e.from = [+b.x.toFixed(2), +b.z.toFixed(2)];
      [b.x, b.z] = to;
    } else if (id === 'repair') {
      b.repairUntil = t + a.time + RULES.tick;
      b.repairNext = t + 1;
    }
    else if (id === 'radar')
      b.radar = this.bots.filter((q) => q !== b && q.alive && dist(q, b) < a.r).map((q) => ({ id: q.tag, x: +q.x.toFixed(1), z: +q.z.toFixed(1) }));
    else if (id === 'smoke') {
      const r = there ? Math.min(RULES.spawn.reach, Math.hypot(x - b.x, z - b.z)) : 0;
      this.smokes.push({ x: b.x + Math.cos(dir) * r, z: b.z + Math.sin(dir) * r, r: a.r, until: t + a.time });
      e.at = [+(b.x + Math.cos(dir) * r).toFixed(2), +(b.z + Math.sin(dir) * r).toFixed(2)];
    } else if (id === 'decoy') {
      this.decoys.push({
        id: this.ids++,
        tag: b.tag,
        by: b,
        x: b.x,
        z: b.z,
        y: 0,
        vx: Math.cos(dir) * 5,
        vz: Math.sin(dir) * 5,
        angle: dir,
        hp: Math.ceil(b.hp),
        weapon: b.weapons[b.cur].id,
        until: t + a.time,
      });
    } else if (id === 'magnet')
      for (const q of this.loot)
        if (dist(q, b) < a.r && this.useful(b, q)) {
          const s = this.rnd() * 7;
          [q.x, q.z] = this.world.freePoint(b.x + Math.cos(s) * 0.8, b.z + Math.sin(s) * 0.8);
          this.say('slide', { l: q.id, at: [+q.x.toFixed(2), +q.z.toFixed(2)] });
        }
    b.cool[id] = t + a.cooldown;
    this.say('use', e);
  }

  apart(L) {
    const m = RULES.radius * 2;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i],
          b = L[j],
          dx = b.x - a.x,
          dz = b.z - a.z,
          l = Math.hypot(dx, dz) || 0.01;
        if (l >= m || Math.abs(a.y - b.y) > 1.4) continue;
        const k = (m - l) / 2 / l;
        a.x -= dx * k;
        a.z -= dz * k;
        b.x += dx * k;
        b.z += dz * k;
        this.world.push(a);
        this.world.push(b);
      }
  }

  // sidste ord hvert eneste tick: ingen står i en væg, går gennem en eller kommer ud af buret
  cage(b) {
    const w = this.world,
      s = (b.safe ||= { x: b.x, z: b.z });
    if (w.touches(b.x, b.z, RULES.radius - 0.1) || !w.sees(s.x, s.z, b.x, b.z)) {
      b.x = s.x;
      b.z = s.z;
      b.vx = b.vz = 0;
    }
    s.x = b.x;
    s.z = b.z;
  }

  fly(dt) {
    const keep = [];
    for (const s of this.shots) {
      const l = Math.min(s.left, s.w.speed * dt),
        dx = s.dx * l,
        dz = s.dz * l;
      let t = this.world.ray(s.x, s.z, dx, dz),
        hit = null;
      for (const b of this.bots) {
        if (b === s.by || !b.alive) continue;
        const q = hitRound(b.x, b.z, RULES.radius, s.x, s.z, dx, dz);
        if (q < t) {
          t = q;
          hit = b;
        }
      }
      for (const d of this.decoys) {
        if (d.by === s.by) continue;
        const q = hitRound(d.x, d.z, RULES.radius, s.x, s.z, dx, dz);
        if (q < t) {
          t = q;
          hit = d;
        }
      }
      const end = t <= 1 || s.left - l <= 0.001;
      s.x += dx * Math.min(1, t);
      s.z += dz * Math.min(1, t);
      s.left -= l;
      if (!end) {
        keep.push(s);
        continue;
      }
      let kind = t <= 1 ? 'wall' : 'air';
      if (hit?.brain) {
        kind = 'bot';
        if (!s.w.blast) this.hurt(hit, s.by, s.w.damage, s.wid, Math.atan2(-s.dz, -s.dx));
      } else if (hit) {
        hit.until = 0;
        kind = 'bot';
      }
      this.say('stop', { s: s.id, x: +s.x.toFixed(2), z: +s.z.toFixed(2), h: kind });
      if (s.w.blast) this.boom(s);
    }
    this.shots = keep;
  }
  boom(s) {
    const x = s.x - s.dx * 0.1,
      z = s.z - s.dz * 0.1;
    this.say('boom', { x: +x.toFixed(2), z: +z.toFixed(2), r: s.w.blast });
    this.noise({ x, z }, 'boom', s.wid);
    for (const b of this.bots) {
      if (!b.alive) continue;
      const l = Math.max(0, Math.hypot(b.x - x, b.z - z) - RULES.radius),
        back = Math.atan2(z - b.z, x - b.x);
      if (l >= s.w.blast || !this.world.sees(x, z, b.x, b.z)) continue;
      this.hurt(b, s.by, s.w.near.find(([far]) => l <= far)[1], s.wid, back);
    }
  }
  // det eneste sted i spillet, hvor nogen mister HP. Der er med vilje intet, som kan blokere eller mindske skaden
  hurt(b, by, n, what, angle) {
    if (!b.alive || b.hp <= 0) return;
    const d = Math.min(b.hp, n);
    b.hp -= d;
    b.healAt = 0;
    if (what !== 'storm' && what !== 'camp') {
      b.repairUntil = 0;
      b.hits.push({ damage: Math.round(d), angle: +(angle ?? 0).toFixed(2), weapon: what });
      this.say('hurt', { b: b.id, by: by?.id, n: Math.round(d) });
    }
    if (by && by !== b) {
      by.dealt += d;
      b.last = { by, t: this.time };
    }
    if (b.hp <= 0) b.end = { by: by && by !== b ? by : b.last && this.time - b.last.t < 8 ? b.last.by : null, what };
  }
  bury(live) {
    const dead = live.filter((b) => b.hp <= 0);
    if (!dead.length) return this.finish();
    this.alive -= dead.length;
    for (const b of dead) {
      b.alive = false;
      b.place = this.alive + 1;
      const k = b.end?.by;
      if (k) k.kills++;
      this.out.push(b);
      this.say('die', { b: b.id, by: k ? k.id : -1, w: b.end?.what, p: b.place });
      b.weapons.slice(1).forEach((w, i) => this.put(w.id, b.x + Math.cos(i * 3), b.z + Math.sin(i * 3), w.ammo, w.reserve));
      for (let i = 0; i < b.medkits; i++) this.put('medkit', b.x + Math.cos(i * 2 + 1), b.z + Math.sin(i * 2 + 1));
      this.put('ammo', b.x, b.z);
    }
    this.finish();
  }
  finish() {
    if (this.result || this.alive > 1) return;
    const N = this.bots.length;
    for (const b of this.bots) if (b.alive) b.place = 1;
    this.result = this.bots
      .map((b) => ({
        id: b.id,
        place: b.place,
        kills: b.kills,
        dealt: Math.round(b.dealt),
        points: (N - b.place) * RULES.score.outlive + b.kills * RULES.score.kill,
      }))
      .sort((a, b) => a.place - b.place || b.points - a.points);
    this.say('over', { b: this.bots.find((b) => b.alive)?.id ?? -1 });
  }

  things(dt) {
    const t = this.time,
      on = (q) => t < q.until;
    this.smokes = this.smokes.filter(on);
    for (const d of this.decoys) {
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      this.world.push(d);
      if (d.bumped) {
        const a = d.angle + 1.9;
        d.angle = a;
        d.vx = Math.cos(a) * 5;
        d.vz = Math.sin(a) * 5;
      }
    }
    this.decoys = this.decoys.filter(on);
  }
}
