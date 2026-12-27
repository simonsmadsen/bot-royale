// Marshall Law: kung fu-kæmper med nunchaku, inspireret af kampspillenes Marshall Law.
//
// Den følger tre bud, altid i den rækkefølge:
//   1. Våben    Uden et godt våben går den efter det bedste, den kender, også hvis der er en fjende i nærheden.
//   2. Undvig   Hvert skud, den kan se, bliver regnet frem tick for tick. Den vælger den retning, hvor færrest rammer,
//               og bruger spurt eller teleport, når benene ikke er hurtige nok.
//   3. Angrib   Først når våben og fødder er på plads, vælger den afstand og presser på.
//
// Sigte og skud koster ingen bevægelse. Den skyder derfor gerne, mens den henter våben eller undviger.
const TUNE = {
  healAt: 80, // brug førstehjælp under så meget HP, når der er ro
  calm: 0.7, // sekunder uden fare, før der er ro
  flip: [0.25, 0.7], // så ofte skifter den side, når den kæmper
  brave: 1.3, // så meget langsommere må vi være om at vinde, før vi søger dækning
  burst: 5, // så meget skade skal vi stå til at tage, før vi bruger spurt eller teleport
  detour: 16, // så langt går den efter et våben, mens en fjende kigger på
  drop: 32, // afstand fra midten, hvor den lander
  still: 4.5, // så mange sekunder må den være samme sted, før den går videre
  third: 3, // hvor nødigt den blander sig, når flere kan se den
};

// Hvor gode våbnene er at have med
const WORTH = { pistol: 1, rocket: 3, shotgun: 4, sniper: 7, smg: 8, rifle: 11 };
const GOOD = 7; // fra og med det her er våbnet godt nok til at gå efter de andre

// Gæt på, hvor en fjende er om t sekunder. Den måler, hvilket gæt der passer bedst på hver fjende
const GUESS = [
  (e, t) => [e.x + e.vx * t, e.z + e.vz * t], // bliver ved med samme fart
  (e, t) => [e.x + e.vx * t * 0.5, e.z + e.vz * t * 0.5], // bremser op
  (e, t) => [e.x + e.mx * t, e.z + e.mz * t], // følger sin gennemsnitsfart
  (e) => [e.x, e.z], // går frem og tilbage på stedet
  (e, t) => [e.x + e.vx * t + e.ax * t * t * 0.5, e.z + e.vz * t + e.az * t * t * 0.5], // drejer
];
const KIAI = ['Wataaa!', 'Hyah!', 'Dragespark!', 'Din guard er åben!', 'Næste!'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const flat = (x, z) => {
  const l = Math.hypot(x, z);
  return l < 0.01 ? { x: 0, z: 0 } : { x: x / l, z: z / l };
};

export default {
  name: 'Marshall Law',
  about: 'Kung fu med nunchaku. Finder det bedste våben, undviger og slår så igen',
  color: '#f2b51d',
  move: 'hopper',
  abilities: ['magnet', 'dash', 'blink'],

  design(kit) {
    const skin = '#d99a6c',
      shade = '#b87848',
      hair = '#17120f',
      pants = '#1b1b22',
      gold = '#f2b51d',
      red = '#d3222a',
      wood = '#8a4b22',
      steel = '#c3ccd4';

    // bar overkrop med brede skuldre, bryst og mavemuskler
    kit.lathe({ points: [[0, 0.88], [0.2, 0.88], [0.21, 1.02], [0.29, 1.28], [0.27, 1.42], [0.1, 1.5], [0, 1.5]], stretch: [1, 1, 0.68], color: skin });
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.125, at: [s * 0.115, 1.32, 0.13], stretch: [1, 0.72, 0.5], color: skin, rough: 0.5 });
      for (const y of [0.98, 1.08, 1.18]) kit.ball({ r: 0.052, at: [s * 0.055, y, 0.145], stretch: [1, 0.8, 0.5], color: shade, rough: 0.5 });
      kit.ball({ r: 0.125, at: [s * 0.32, 1.38, 0], color: skin });
    }
    // sort bælte med gul kant og løse ender
    kit.cylinder({ r: 0.225, h: 0.1, at: [0, 0.88, 0], stretch: [1, 1, 0.78], color: gold });
    kit.box({ size: [0.1, 0.1, 0.06], at: [0, 0.88, 0.18], round: 0.02, color: red });
    for (const s of [-1, 1]) kit.box({ size: [0.055, 0.3, 0.025], at: [s * 0.06, 0.72, 0.21], turn: [-8, 0, s * 10], color: red, swing: { axis: 'x', deg: 14, speed: 1.5, phase: s, when: 'walk' } });

    // hoved: pandehår, øjenbryn, overskæg og fipskæg
    kit.cylinder({ r: 0.08, h: 0.14, at: [0, 1.53, 0], color: skin });
    kit.ball({ r: 0.175, at: [0, 1.71, 0.02], stretch: [0.92, 1.12, 1], color: skin });
    kit.ball({ r: 0.195, at: [0, 1.77, -0.035], stretch: [1, 1, 1], color: hair, rough: 0.35 });
    for (const x of [-0.1, -0.035, 0.035, 0.1]) kit.cone({ r: 0.05, h: 0.13, at: [x, 1.8, 0.155], turn: [168, 0, x * 60], color: hair, rough: 0.35 });
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.03, at: [s * 0.065, 1.705, 0.18], stretch: [1.2, 0.7, 0.5], color: '#ffffff', rough: 0.2 });
      kit.ball({ r: 0.016, at: [s * 0.062, 1.705, 0.196], color: hair, rough: 0.2 });
      kit.box({ size: [0.085, 0.022, 0.03], at: [s * 0.068, 1.745, 0.188], turn: [0, 0, s * 18], color: hair });
      kit.box({ size: [0.075, 0.02, 0.025], at: [s * 0.036, 1.632, 0.187], turn: [0, 0, s * -16], color: hair });
      kit.ball({ r: 0.04, at: [s * 0.165, 1.69, 0.01], stretch: [0.5, 1, 0.8], color: skin });
    }
    kit.ball({ r: 0.028, at: [0, 1.67, 0.2], color: shade });
    kit.cone({ r: 0.035, h: 0.07, at: [0, 1.545, 0.155], turn: [180, 0, 0], color: hair });

    // brede bukser i kampstilling, med gul stribe og kung fu-sko
    for (const s of [-1, 1]) {
      const leg = kit.group({ at: [s * 0.13, 0.84, 0], turn: [0, 0, s * 16], swing: { axis: 'x', deg: 30, speed: 1.8, phase: s > 0 ? 0 : Math.PI, when: 'walk' } });
      kit.cylinder({ in: leg, r: 0.17, top: 0.13, h: 0.72, at: [0, -0.36, 0], color: pants, rough: 0.8 });
      kit.box({ in: leg, size: [0.025, 0.66, 0.07], at: [s * 0.148, -0.36, 0], turn: [0, 0, s * 3], color: gold });
      kit.ball({ in: leg, r: 0.11, at: [0, -0.76, 0.06], stretch: [0.85, 0.55, 1.5], color: red });
    }

    // venstre arm er i guard med åben hånd
    kit.capsule({ r: 0.075, h: 0.2, at: [-0.45, 1.27, 0.07], turn: [-25, 0, -52], color: skin });
    kit.capsule({ r: 0.065, h: 0.2, at: [-0.6, 1.3, 0.24], turn: [55, 0, 12], color: skin });
    kit.cylinder({ r: 0.078, h: 0.1, at: [-0.61, 1.36, 0.32], turn: [55, 0, 12], color: gold });
    kit.box({ size: [0.1, 0.17, 0.05], at: [-0.63, 1.49, 0.41], turn: [10, 0, 8], round: 0.02, color: skin });

    // højre arm svinger nunchakuen
    kit.capsule({ r: 0.075, h: 0.2, at: [0.45, 1.36, 0.05], turn: [-10, 0, 82], color: skin });
    kit.capsule({ r: 0.065, h: 0.16, at: [0.6, 1.45, 0.14], turn: [30, 0, -10], color: skin });
    kit.cylinder({ r: 0.078, h: 0.08, at: [0.615, 1.53, 0.18], turn: [30, 0, -10], color: gold });
    kit.ball({ r: 0.085, at: [0.63, 1.62, 0.24], color: skin });
    kit.cylinder({ r: 0.035, h: 0.36, at: [0.63, 1.62, 0.24], turn: [90, 0, 0], color: wood, rough: 0.4 });
    const chuck = kit.group({ at: [0.63, 1.62, 0.44], spin: { axis: 'z', speed: 13 } });
    for (let i = 0; i < 3; i++) kit.ring({ in: chuck, r: 0.022, thick: 0.007, at: [0, 0.03 + i * 0.035, 0], turn: [0, i * 90, 0], color: steel, metal: 0.8, rough: 0.25 });
    kit.cylinder({ in: chuck, r: 0.035, h: 0.24, at: [0, 0.25, 0], color: wood, rough: 0.4 });
    for (const y of [0.14, 0.36]) kit.cylinder({ in: chuck, r: 0.039, h: 0.025, at: [0, y, 0], color: gold, metal: 0.5, rough: 0.3 });

    // spillets eget våben sidder ved venstre hånd
    kit.gun(-0.5, 1.12, 0.4);
  },

  drop() {
    const a = random(0, Math.PI * 2);
    return { x: Math.cos(a) * TUNE.drop, z: Math.sin(a) * TUNE.drop };
  },

  start(me, map) {
    this.map = map;
    this.foes = new Map();
    this.loot = new Map();
    this.noise = this.goal = this.away = this.cover = this.lootGoal = null;
    this.side = random() < 0.5 ? 1 : -1;
    this.flipAt = 0;
    this.seenAt = this.hitAt = this.dangerAt = this.coverAt = this.burstAt = -9;
    this.skip = new Set(); // ting, der ikke er til at få fat i
    this.empty = [];
    this.kills = 0;
    this.makeGrid(map);
  },

  think(me, world) {
    this.me = me;
    this.world = world;
    this.t = world.time;
    this.remember();
    this.swapping = false;
    const foe = this.pickFoe(),
      o = {};
    this.armed = me.weapons.some((w) => WORTH[w.id] >= GOOD && w.ammo + w.reserve > 0);
    if (foe) this.attack(o, foe);
    else this.scout(o);
    if (!o.still) {
      const want = foe ? this.footwork(o, foe) : this.travel(o);
      if (!o.still) this.dodge(o, want, foe);
    }
    this.grab(o, foe);
    // i luften er den hurtigst og går lige hurtigt i alle retninger
    if (!o.heal && !o.still) o.jump = true;
    if (me.kills > this.kills) {
      o.say = KIAI[this.kills % KIAI.length];
      this.kills = me.kills;
    }
    return { move: o.move, aim: o.aim, fire: o.fire, weapon: o.weapon, reload: o.reload, jump: o.jump, take: o.take, heal: o.heal, use: o.use, say: o.say };
  },

  // ------------------------------------------------ banen
  // Et net med felter på en halv meter, så det går hurtigt at slå op, om der er noget i vejen
  makeGrid(map) {
    const n = (this.n = Math.ceil(map.size * 1.1) * 4 + 1),
      R = (this.half = (n - 1) / 4),
      grid = (this.grid = new Uint8Array(n * n));
    for (let i = 0; i < n * n; i++) if (this.edge((i % n) / 2 - R, Math.floor(i / n) / 2 - R) < 0.6) grid[i] = 2;
    for (const [boxes, mark] of [
      [map.low, 1],
      [map.walls, 2],
    ])
      for (const b of boxes) {
        const w = b.w / 2 + 0.5,
          d = b.d / 2 + 0.5;
        for (let x = Math.ceil((b.x - w + R) * 2); x <= (b.x + w + R) * 2; x++)
          for (let z = Math.ceil((b.z - d + R) * 2); z <= (b.z + d + R) * 2; z++) if (x >= 0 && z >= 0 && x < n && z < n) grid[z * n + x] = mark;
      }
    // steder, den kan stå i læ
    this.spots = [];
    for (let x = -R + 2; x < R; x += 2.5) for (let z = -R + 2; z < R; z += 2.5) if (this.edge(x, z) > 1.5 && !this.solid(x, z)) this.spots.push({ x, z });
  },
  // meter ud til buret. En ottekant har fire lige og fire skrå sider
  edge(x, z) {
    const a = Math.abs(x),
      b = Math.abs(z);
    return this.map.size - (this.map.sides === 8 ? Math.max(a, b, (a + b) * Math.SQRT1_2) : Math.hypot(a, b));
  },
  solid(x, z) {
    const v = this.grid[Math.round((z + this.half) * 2) * this.n + Math.round((x + this.half) * 2)];
    return v === undefined ? 2 : v;
  },
  // er der frit mellem to punkter?
  open(a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const w of this.map.walls) {
      const x = w.x - a.x,
        z = w.z - a.z;
      if (Math.abs(x - dx / 2) * 2 > w.w + Math.abs(dx) || Math.abs(z - dz / 2) * 2 > w.d + Math.abs(dz)) continue;
      if (2 * Math.abs(x * dz - z * dx) <= w.w * Math.abs(dz) + w.d * Math.abs(dx)) return false;
    }
    return true;
  },

  // ------------------------------------------------ hukommelse
  remember() {
    const { me, world, t } = this,
      now = new Map();
    // en dobbeltgænger har samme nummer som sin ejer, men går altid lige ud med farten 5
    for (const e of world.enemies) {
      const fake = Math.abs(Math.hypot(e.vx, e.vz) - 5) < 0.02 && Math.abs(turnTo(Math.atan2(e.vz, e.vx), e.angle)) < 0.03,
        other = now.get(e.id);
      if (!other || (other.fake && !fake)) now.set(e.id, { ...e, fake });
    }
    for (const [id, e] of now) {
      let f = this.foes.get(id);
      if (!f) this.foes.set(id, (f = { id, past: [], score: GUESS.map((_, i) => (i ? 0.45 : 0.5)), mx: 0, mz: 0, ax: 0, az: 0, seen: -9 }));
      const gap = t - f.seen;
      if (gap > 0.3) {
        f.past = [];
        f.mx = e.vx;
        f.mz = e.vz;
        f.ax = f.az = 0;
      } else if (gap > 0) {
        f.ax += ((e.vx - f.vx) / gap - f.ax) * 0.4;
        f.az += ((e.vz - f.vz) / gap - f.az) * 0.4;
        f.mx += (e.vx - f.mx) * 0.12;
        f.mz += (e.vz - f.mz) * 0.12;
      }
      Object.assign(f, e, { seen: t, gone: false });
      this.learn(f);
      f.past.push({ t, x: f.x, z: f.z, vx: f.vx, vz: f.vz, mx: f.mx, mz: f.mz, ax: f.ax, az: f.az });
      if (f.past.length > 14) f.past.shift();
    }
    for (const [id, f] of this.foes) {
      if (t - f.seen > 12) this.foes.delete(id);
      // den er der ikke mere, hvor vi så den sidst
      else if (f.seen < t && !f.gone && distance(f) < 30 && Math.abs(turnTo(angleTo(f))) < 1 && canSee(f)) f.gone = true;
    }
    if (world.enemies.length) this.seenAt = t;

    for (const l of world.loot) this.loot.set(l.id, { ...l, seen: t });
    for (const [id, l] of this.loot) if (l.seen < t && world.loot.length < 24 && distance(l) < 33 && (distance(l) < 4.5 || Math.abs(turnTo(angleTo(l))) < 1.1) && canSee(l)) this.loot.delete(id);

    for (const h of world.hits) {
      this.hitAt = t;
      this.hitFrom = h.angle;
    }
    for (const s of world.sounds) {
      const p = { x: me.x + Math.cos(s.angle) * s.distance, z: me.z + Math.sin(s.angle) * s.distance, d: s.distance, angle: s.angle, t };
      if (!this.noise || t - this.noise.t > 1.5 || s.distance < this.noise.d) this.noise = p;
    }
  },
  // hvilket gæt ville have ramt, hvis vi havde skudt for lidt siden?
  learn(f) {
    if (f.past.length < 4) return;
    const fly = clamp(f.distance / WEAPONS[this.me.weapon].speed, 0.1, 0.8);
    let old = f.past[0];
    for (const p of f.past) if (this.t - p.t >= fly) old = p;
    const dt = this.t - old.t;
    if (dt < 0.06) return;
    for (let i = 0; i < GUESS.length; i++) {
      const [x, z] = GUESS[i](old, dt);
      f.score[i] += (clamp(1.25 - Math.hypot(x - f.x, z - f.z), 0, 1) - f.score[i]) * 0.06;
    }
  },
  lastFoe() {
    let best = null;
    for (const f of this.foes.values()) if (!f.fake && (!best || f.seen > best.seen)) best = f;
    return best;
  },

  // ------------------------------------------------ 1. våben
  value(l) {
    const me = this.me,
      have = me.weapons.find((w) => w.id === l.what);
    // førstehjælp: jo mere vi mangler den, jo længere går vi efter den. Et godt våben til tomme hænder vejer stadig tungest
    if (l.what === 'medkit') {
      if (me.medkits >= RULES.medkit.max) return 0;
      if (this.needsKit()) return me.hp < 50 ? 20 : 16;
      return me.medkits ? 8 : 12;
    }
    if (l.what === 'ammo') {
      let v = 0;
      for (const w of me.weapons.slice(1)) if (w.reserve < WEAPONS[w.id].reserve * 0.7) v = Math.max(v, w.reserve < WEAPONS[w.id].mag ? 5 : 2);
      return v;
    }
    if (have) return have.reserve < WEAPONS[l.what].reserve * 0.5 ? 3 : 0;
    // et våben, vi selv har smidt, fordi det var tomt
    if (this.empty.some((e) => e.what === l.what && distance(e, l) < 2.5)) return 0;
    const better = me.weapons.length <= RULES.slots ? WORTH[l.what] : Math.max(0, WORTH[l.what] - this.worth(this.worst()));
    return !this.armed && WORTH[l.what] >= GOOD ? better * 3 : better;
  },
  // såret og uden førstehjælp i lommen
  needsKit() {
    return !this.me.medkits && this.me.hp <= TUNE.healAt;
  },
  bestLoot(rush, only) {
    const zone = this.world.zone,
      n = zone.next;
    let best = null,
      top = rush ? 0.6 : 0.12;
    for (const l of this.loot.values()) {
      const v = this.value(l),
        d = distance(l);
      if (!v || this.skip.has(l.id) || (only && !only(l, d))) continue;
      if ((distance(l, n) > n.r && zone.seconds < d / 6 + 4) || distance(l, zone) > zone.r) continue;
      const s = (v / (d + 4)) * (l.id === this.lootId ? 1.3 : 1);
      if (s > top) {
        top = s;
        best = l;
      }
    }
    this.lootId = best?.id;
    return best;
  },
  grab(o, foe) {
    const me = this.me;
    // magneten henter ting hurtigere end benene
    if (me.ready.magnet && !o.use) {
      let v = 0;
      for (const l of this.world.loot) if (l.distance > 2 && l.distance < 11.5 && (WORTH[l.what] || !foe || (l.what === 'medkit' && this.needsKit()))) v = Math.max(v, this.value(l));
      if (v >= 5) o.use = 'magnet';
    }
    if (o.heal || o.take || this.swapping) return;
    // take samler det nærmeste op, som spillet mener, vi kan bruge
    const L = this.world.loot.filter((l) => l.distance < RULES.reach && this.useful(l)),
      near = L[0];
    if (!near || !(this.value(near) || near.what === 'ammo')) return;
    if (me.weapons.length > RULES.slots && L.some((l) => this.fresh(l))) {
      // hænderne er fulde, og der ligger et våben ved siden af. Hold det dårligste frem, så det bedste aldrig ryger
      if (this.fresh(near) || o.fire) return;
      o.weapon = this.worst().id;
      o.reload = false;
    }
    o.take = true;
  },
  useful(l) {
    const have = this.me.weapons.find((w) => w.id === l.what);
    if (l.what === 'medkit') return this.me.medkits < RULES.medkit.max;
    if (l.what === 'ammo') return this.me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].reserve);
    return !have || have.reserve < WEAPONS[l.what].reserve;
  },
  // et våben, vi ikke har
  fresh(l) {
    return !!WORTH[l.what] && !this.me.weapons.some((w) => w.id === l.what);
  },
  worth(w) {
    return w.ammo + w.reserve > 0 ? WORTH[w.id] : 0;
  },
  worst() {
    return this.me.weapons.slice(1).sort((a, b) => this.worth(a) - this.worth(b))[0];
  },
  // Bytter det dårligste våben ud. En ordre gælder i to ticks, og det gamle våben lander for vores fødder.
  // Rækker vi ud for tidligt, får vi det altså igen i andet tick. Derfor skal det nye først være inden for rækkevidde dér
  swap(o, l) {
    const { me, t } = this,
      u = toward(l),
      d = distance(l),
      step = (me.vx * u.x + me.vz * u.z) * RULES.tick;
    if (this.swapId !== l.id) {
      this.swapId = l.id;
      this.swapAt = t;
    }
    if (t - this.swapAt > 2.5) this.skip.add(l.id);
    this.swapping = true;
    if (d <= RULES.reach) return away(l);
    if (d - step < RULES.reach - 0.02) {
      const bad = this.worst();
      if (!this.worth(bad)) this.empty.push({ what: bad.id, x: me.x, z: me.z });
      o.weapon = bad.id;
      o.reload = false;
      o.take = true;
      return u;
    }
    return d - step * 2 < RULES.reach ? away(l) : u;
  },

  // ------------------------------------------------ 2. undvig
  // Alle skud på vej herhen, regnet om til skade. Farten afslører våbnet
  incoming() {
    const me = this.me;
    return this.world.shots
      .map((s) => {
        const v = Math.hypot(s.vx, s.vz),
          along = ((me.x - s.x) * s.vx + (me.z - s.z) * s.vz) / v,
          side = Math.abs((me.x - s.x) * s.vz - (me.z - s.z) * s.vx) / v;
        return { ...s, along, side, hurt: s.rocket ? 45 : v > 95 ? 62 : v > 60 ? 17 : v > 47 ? 8 : v > 43 ? 12 : 9 };
      })
      .filter((s) => s.along > -0.5 && s.side < (s.rocket ? 8 : 4.5));
  },
  // Går en rute igennem i hovedet, tick for tick som spillet selv gør det, og lægger den skade sammen, den koster
  harm(shots, dx, dz, dash) {
    const me = this.me,
      dt = RULES.tick,
      m = MOVES[this.move],
      top = m.air || m.speed,
      k = 1 - Math.exp(-m.grip * dt * (m.air ? 0.5 : 1)),
      N = 15;
    let x = me.x,
      z = me.z,
      vx = me.vx,
      vz = me.vz,
      wall = 0,
      sum = 0;
    const X = [],
      Z = [];
    for (let q = 0; q < N; q++) {
      if (dash && q < 8) {
        vx = dx * ABILITIES.dash.speed;
        vz = dz * ABILITIES.dash.speed;
      } else {
        vx += (dx * top - vx) * k;
        vz += (dz * top - vz) * k;
      }
      const nx = x + vx * dt,
        nz = z + vz * dt;
      if (this.solid(nx, nz) === 2) wall ||= N - q;
      else {
        x = nx;
        z = nz;
      }
      X.push(x);
      Z.push(z);
    }
    for (const s of shots) {
      const sx = s.vx * dt,
        sz = s.vz * dt,
        ll = sx * sx + sz * sz;
      let miss = 99,
        when = 0;
      for (let q = 0; q < N; q++) {
        const px = X[q] - s.x - sx * q,
          pz = Z[q] - s.z - sz * q,
          u = clamp((px * sx + pz * sz) / ll, 0, 1),
          d = Math.hypot(px - sx * u, pz - sz * u);
        if (d < miss) {
          miss = d;
          when = q;
        }
      }
      const p = s.rocket ? clamp((4.5 - miss) / 3.5, 0, 1) : clamp((0.8 - miss) / 0.28, 0, 1);
      sum += p * s.hurt * (1 - when * 0.02);
    }
    return { sum, wall, x, z };
  },
  dodge(o, want, foe) {
    const { me, t } = this,
      shots = this.incoming(),
      zone = this.world.zone;
    let best = want,
      top = -1e9,
      risk = 0;
    for (let i = -1; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        dx = i < 0 ? want.x : Math.cos(a),
        dz = i < 0 ? want.z : Math.sin(a),
        h = this.harm(shots, dx, dz),
        out = Math.hypot(h.x - zone.x, h.z - zone.z) - zone.r + 0.5,
        s = (dx * want.x + dz * want.z) * 5 + (i < 0 ? 0.5 : 0) - h.sum - h.wall * 0.6 - clamp(out, 0, 2) * zone.damage * 0.5;
      if (s > top) {
        top = s;
        best = { x: dx, z: dz };
        risk = h.sum;
      }
    }
    o.move = best;
    if (risk > 1) this.dangerAt = t;
    // benene er ikke hurtige nok: spurt eller teleport
    const limit = me.hp <= risk + 1 ? 1 : TUNE.burst;
    if (o.use || risk < limit || t - this.burstAt < 0.3 || !(me.ready.dash || me.ready.blink)) return;
    this.burst(o, want, shots, risk, foe);
  },
  burst(o, want, shots, risk, foe) {
    const { me, t } = this,
      zone = this.world.zone;
    let top = -risk + 4,
      use = null;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        dx = Math.cos(a),
        dz = Math.sin(a);
      for (const id of ['dash', 'blink']) {
        if (!me.ready[id]) continue;
        let x, z, sum;
        if (id === 'dash') {
          const h = this.harm(shots, dx, dz, true);
          if (h.wall > 7) continue;
          ({ x, z, sum } = h);
        } else {
          let far = 0;
          for (let r = 0.5; r <= 8.5 && this.solid(me.x + dx * r, me.z + dz * r) !== 2; r += 0.5) if (!this.solid(me.x + dx * r, me.z + dz * r)) far = r;
          if (far < 2.5) continue;
          x = me.x + dx * far;
          z = me.z + dz * far;
          sum = 0;
          for (const s of shots) {
            const v = Math.hypot(s.vx, s.vz),
              side = Math.abs((x - s.x) * s.vz - (z - s.z) * s.vx) / v;
            if (side < (s.rocket ? 3 : 0.8) && (x - s.x) * s.vx + (z - s.z) * s.vz > 0) sum += s.hurt;
          }
        }
        let s = -sum + (dx * want.x + dz * want.z) * 3 - (id === 'blink' ? 3 : 0);
        if (Math.hypot(x - zone.x, z - zone.z) > zone.r - 0.5) s -= 4 * zone.damage;
        if (foe && Math.hypot(x - foe.x, z - foe.z) < 4) s -= 6;
        if (s > top) {
          top = s;
          use = { id, x: me.x + dx * 9, z: me.z + dz * 9 };
          if (id === 'blink') use = { id, x, z };
        }
      }
    }
    if (!use) return;
    o.use = use;
    o.heal = false;
    this.burstAt = t;
  },
  findCover() {
    const { me, t } = this;
    if (t - this.coverAt < 0.3) return this.cover;
    this.coverAt = t;
    const threats = [...this.foes.values()].filter((f) => t - f.seen < 3 && !f.gone).slice(0, 4),
      zone = this.world.zone;
    let best = null,
      top = 1e9;
    for (const p of this.spots) {
      const d = distance(p);
      if (d > 16 || d >= top || distance(p, zone) > zone.r - 1) continue;
      let s = d;
      for (const f of threats) s += Math.max(0, 9 - distance(p, f));
      if (s < top && threats.every((f) => !this.open(f, p))) {
        top = s;
        best = p;
      }
    }
    return (this.cover = best);
  },

  // ------------------------------------------------ 3. angrib
  // cirka hvor meget skade et våben gør i sekundet på den afstand
  power(id, d) {
    const w = WEAPONS[id];
    if (d > w.range + 0.5 || (id === 'rocket' && d < 6)) return 0;
    const q = Math.min(1, 0.5 / (Math.max(d, 0.5) * w.spread)),
      hit = 1 - (1 - q) * (1 - q),
      luck = 1 / (1 + Math.pow(d / w.speed / 0.32, 2));
    return id === 'rocket' ? 19 * hit : w.damage * w.pellets * w.rate * hit * luck;
  },
  pickWeapon(d) {
    const me = this.me;
    let best = 'pistol',
      top = -1;
    for (const w of me.weapons) {
      if (!w.ammo && !w.reserve) continue;
      let s = this.power(w.id, d);
      if (!w.ammo) s *= me.reloading && w.id === me.weapon ? 0.45 : 0.2;
      else if (w.ammo * WEAPONS[w.id].damage * WEAPONS[w.id].pellets < 20) s *= 0.8;
      if (w.id === me.weapon) s = s * 1.25 + 0.5;
      if (s > top) {
        top = s;
        best = w.id;
      }
    }
    return best;
  },
  pickFoe() {
    let best = null,
      top = 1e9;
    this.eyes = 0;
    for (const f of this.foes.values()) {
      if (f.seen < this.t) continue;
      const p = Math.max(1, this.power(this.pickWeapon(f.distance), f.distance)),
        facing = Math.abs(turnTo(angleTo(this.me, f), f.angle)) < 0.35;
      if (facing && !f.fake) this.eyes++;
      let s = f.hp / p + f.distance * 0.04 - (facing ? 0.6 : 0) + (f.fake ? 3 : 0) + Math.abs(turnTo(angleTo(f))) * 0.3;
      if (f.id === this.target) s -= 0.6;
      if (s < top) {
        top = s;
        best = f;
      }
    }
    this.target = best?.id;
    return best;
  },
  aimAt(f, weapon) {
    let best = 0;
    for (let i = 1; i < GUESS.length; i++) if (f.score[i] > f.score[best] + 0.02) best = i;
    const v = WEAPONS[weapon].speed;
    let s = f.distance / v,
      p = [f.x, f.z];
    for (let i = 0; i < 3; i++) {
      p = GUESS[best](f, s);
      s = Math.hypot(p[0] - this.me.x, p[1] - this.me.z) / v;
    }
    // en fjende kan ikke løbe ind i en væg
    if (this.solid(p[0], p[1]) === 2) p = [(p[0] + f.x) / 2, (p[1] + f.z) / 2];
    return { x: p[0], z: p[1] };
  },
  attack(o, f) {
    const me = this.me,
      id = this.pickWeapon(f.distance),
      p = this.aimAt(f, id),
      d = distance(p),
      off = Math.abs(turnTo(angleTo(p)));
    if (id !== me.weapon) o.weapon = id;
    o.aim = { x: p.x, z: p.z };
    o.fire = d < WEAPONS[id].range + 0.4 && off < 0.2 + 0.5 / Math.max(1, d) && canSee(p) && !(id === 'rocket' && d < 6);
    this.gun = id;
  },
  // den afstand, hvor vi har størst fordel
  bestRange(f, weapon) {
    let best = f.distance,
      top = -1e9;
    for (let d = 3; d <= 33; d += 3) {
      const s = this.power(weapon, d) - this.power(f.weapon, d) * 0.8 - Math.abs(d - f.distance) * 0.9;
      if (s > top) {
        top = s;
        best = d;
      }
    }
    return best;
  },
  // hvor vil vi hen, mens en fjende kan se os?
  footwork(o, f) {
    const { me, t, world } = this;
    if (t > this.flipAt || me.blocked) {
      this.side = -this.side;
      this.flipAt = t + random(...TUNE.flip);
    }
    const s = around(f, this.side),
      pull = this.stormPull();
    const far = this.restless();
    if (far) {
      const g = goTo(far);
      return flat(g.x + s.x * 0.5, g.z + s.z * 0.5);
    }
    // bud 1: uden et godt våben er våbnet vigtigere end kampen
    if (!this.armed) {
      const l = this.bestLoot(false, (q, d) => WORTH[q.what] > 1 && d < TUNE.detour && d < distance(q, f) + 6);
      if (l) {
        const g = goTo(l);
        return flat(g.x * 1.6 + s.x * 0.3 + pull.x, g.z * 1.6 + s.z * 0.3 + pull.z);
      }
    }
    // såret uden førstehjælp: hent den, hvis vi kan nå den før fjenden
    if (this.needsKit()) {
      const l = this.bestLoot(false, (q, d) => q.what === 'medkit' && d < TUNE.detour && d < distance(q, f));
      if (l) {
        const g = goTo(l);
        return flat(g.x * 1.6 + s.x * 0.3 + pull.x, g.z * 1.6 + s.z * 0.3 + pull.z);
      }
    }
    // bud 2: står vi til at tabe, så i dækning
    const mine = f.hp / Math.max(1, this.power(this.gun, f.distance)),
      theirs = me.hp / Math.max(1, this.power(f.weapon, f.distance)),
      losing = mine > theirs * TUNE.brave || (this.eyes > 1 && world.alive > 2 && me.hp < 100 - 100 / TUNE.third),
      c = losing && zoneOk(world) ? this.findCover() : null;
    if (c) {
      const g = goTo(c);
      return flat(g.x * 1.5 + s.x * 0.3 + pull.x, g.z * 1.5 + s.z * 0.3 + pull.z);
    }
    // bud 3: find den rigtige afstand, og hold os i bevægelse på tværs
    const push = clamp((f.distance - this.bestRange(f, this.gun)) / 6, -0.9, 0.9),
      a = toward(f);
    return flat(a.x * push + s.x + pull.x, a.z * push + s.z + pull.z);
  },

  // ------------------------------------------------ når der ikke er nogen at se
  scout(o) {
    const { me, t } = this,
      last = this.lastFoe();
    if (t - this.hitAt < 0.8) o.aim = this.hitFrom;
    else if (last && t - last.seen < 1.6) o.aim = { x: last.x + last.mx * 0.4, z: last.z + last.mz * 0.4 };
    else if (this.noise && t - this.noise.t < 0.4 && this.noise.d < 35) o.aim = this.noise.angle;
    else o.aim = me.angle + 0.9; // se sig om hele vejen rundt
  },
  travel(o) {
    const { me, world, t } = this,
      quiet = t - Math.max(this.seenAt, this.hitAt, this.dangerAt) > TUNE.calm,
      zone = world.zone,
      next = zone.next,
      out = distance(next) - next.r,
      left = zone.closing ? 0 : zone.seconds,
      rush = !zone.inside || (out > 0 && left < out / 6 + 2),
      last = this.lastFoe();
    this.tidyGuns(o);
    if (zone.inside && !(rush && zone.damage > 2)) {
      if (me.ready.repair && me.hp <= 72 && quiet && me.still < 4) o.use = 'repair';
      if (o.use === 'repair' || (me.cooldown.repair > ABILITIES.repair.cooldown - ABILITIES.repair.time - 0.1 && t - this.hitAt > 3 && me.hp < 100)) {
        o.still = true;
        return null;
      }
      if (me.medkits && me.hp <= TUNE.healAt && (quiet || me.healing)) o.heal = true;
    }
    let goal = this.restless();
    if (!goal && rush) goal = this.inRing(next, 0.6);
    if (!this.away && (!goal || (zone.inside && zone.damage < 3))) goal = this.bestLoot(rush) || goal;
    if (!goal && t - this.seenAt < 5 && me.hp < 45 && me.still < 5) goal = this.findCover();
    if (!goal && this.armed && last && t - last.seen < 8 && me.hp > 45 && !last.gone) goal = last;
    if (!goal && this.armed && this.noise && t - this.noise.t < 5 && me.hp > 60 && distance(this.noise) > 6 && distance(this.noise, next) < next.r + 4) goal = this.noise;
    if (!goal) {
      if (!this.goal || distance(this.goal) < 2 || distance(this.goal, next) > next.r || t > this.goalUntil || me.still > 5) {
        const a = random(0, Math.PI * 2),
          r = next.r * random(0.2, 0.75);
        this.goal = { x: next.x + Math.cos(a) * r, z: next.z + Math.sin(a) * r };
        this.goalUntil = t + 8;
      }
      goal = this.goal;
    }
    if (this.fresh(goal) && me.weapons.length > RULES.slots && distance(goal) < 2.6 && canSee(goal) && !o.heal) return this.swap(o, goal);
    const g = goTo(goal);
    if (!zone.inside && me.ready.dash && zone.damage > 1) o.use = { id: 'dash', x: me.x + g.x * 7, z: me.z + g.z * 7 };
    return g;
  },
  // Ingen må campe. Har vi været samme sted i nogle sekunder, går vi et andet sted hen
  restless() {
    const { me, world } = this,
      zone = world.zone;
    if (me.still < TUNE.still || zone.r <= RULES.camp.ring) return (this.away = null);
    if (!this.away) {
      let top = -1e9;
      for (const p of this.spots) {
        const s = -Math.abs(distance(p) - 9) - Math.max(0, distance(p, zone.next) - zone.next.r) * 0.5 + random(0, 3) - (distance(p, zone) > zone.r - 2 ? 50 : 0);
        if (s > top) {
          top = s;
          this.away = p;
        }
      }
    }
    return this.away;
  },
  inRing(ring, part) {
    const l = distance(ring) || 1,
      k = Math.min(1, (ring.r * part) / l);
    return { x: ring.x + (this.me.x - ring.x) * k, z: ring.z + (this.me.z - ring.z) * k };
  },
  // træk ind mod ringen, også midt i en kamp
  stormPull() {
    const { me, world } = this,
      z = world.zone,
      l = distance(z) || 1,
      n = z.next,
      nl = distance(n) || 1,
      k = clamp((l - z.r + 3) / 3, 0, 1.5) * (z.damage > 2 ? 2 : 1),
      m = nl > n.r && (z.closing || z.seconds < 5) ? 0.5 : 0;
    return { x: ((z.x - me.x) / l) * k + ((n.x - me.x) / nl) * m, z: ((z.z - me.z) / l) * k + ((n.z - me.z) / nl) * m };
  },
  tidyGuns(o) {
    const me = this.me;
    if (me.reloading) return;
    const low = me.weapons.filter((w) => w.reserve > 0 && w.ammo < WEAPONS[w.id].mag * 0.75).sort((a, b) => WORTH[b.id] - WORTH[a.id])[0];
    if (low) {
      if (low.id !== me.weapon) o.weapon = low.id;
      o.reload = true;
      return;
    }
    const best = me.weapons.filter((w) => w.ammo).sort((a, b) => WORTH[b.id] - WORTH[a.id])[0];
    if (best && best.id !== me.weapon) o.weapon = best.id;
  },
};
const zoneOk = (w) => w.zone.inside && w.zone.r > 6;
