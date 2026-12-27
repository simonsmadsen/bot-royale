// Afstande, sigtelinjer, sammenstød og ruter på banen.
import { RULES } from '../rules.js';
import { sidesOf } from './map.js';
const G = 1,
  CLEAR = RULES.radius + 0.12;

// hvor på linjen fra a til b (0 til 1) rammes kassen eller cirklen? 2 betyder aldrig
export function hitBox(b, x, z, dx, dz) {
  let t0 = 0,
    t1 = 1;
  for (const [p, v, c, s] of [
    [x, dx, b.x, b.w / 2],
    [z, dz, b.z, b.d / 2],
  ]) {
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(p - c) > s) return 2;
    } else {
      let a = (c - s - p) / v,
        e = (c + s - p) / v;
      if (a > e) [a, e] = [e, a];
      if (a > t0) t0 = a;
      if (e < t1) t1 = e;
      if (t0 > t1) return 2;
    }
  }
  return t0;
}
export function hitRound(cx, cz, r, x, z, dx, dz) {
  const fx = x - cx,
    fz = z - cz,
    c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  const a = dx * dx + dz * dz,
    b = fx * dx + fz * dz;
  if (b >= 0 || a < 1e-12) return 2;
  const q = b * b - a * c;
  if (q < 0) return 2;
  const t = (-b - Math.sqrt(q)) / a;
  return t <= 1 ? t : 2;
}

export class World {
  constructor(map) {
    this.map = map;
    this.R = map.R;
    this.sides = sidesOf(map);
    this.tall = map.boxes.filter((b) => !b.low);
    this.low = map.boxes.filter((b) => b.low);
    const n = (this.n = Math.ceil(map.R / G) * 2 + 3);
    this.o = (n - 1) / 2;
    this.shut = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (this.blocked(...this.at(i, j))) this.shut[j * n + i] = 1;
    this.cost = new Float32Array(n * n);
    this.from = new Int32Array(n * n);
    this.mark = new Uint32Array(n * n);
    this.run = 0;
  }
  // hvor langt ude mod buret er punktet? Ved kanten er det præcis R, også i en ottekant
  out(x, z) {
    if (!this.sides.length) return Math.hypot(x, z);
    let m = 0;
    for (const [a, b] of this.sides) m = Math.max(m, a * x + b * z);
    return m;
  }
  // punktet selv, eller det nærmeste på vej mod midten, der er højst m ude
  within(x, z, m) {
    const k = Math.min(1, m / (this.out(x, z) || 1));
    return [x * k, z * k];
  }
  at(i, j) {
    return [(i - this.o) * G, (j - this.o) * G];
  }
  cell(x, z) {
    const c = (v) => Math.max(0, Math.min(this.n - 1, Math.round(v / G + this.o)));
    return c(z) * this.n + c(x);
  }
  blocked(x, z, r = CLEAR) {
    if (this.out(x, z) > this.R - r) return true;
    for (const b of this.map.boxes) {
      const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2),
        dz = Math.max(0, Math.abs(z - b.z) - b.d / 2);
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }
  // første væg på linjen. Burets tremmer stopper også skud
  ray(x, z, dx, dz) {
    let t = 2;
    for (const [a, b] of this.sides) {
      const v = a * dx + b * dz,
        l = this.R - a * x - b * z;
      if (v > l && v > 0) t = Math.min(t, Math.max(0, l / v));
    }
    if (!this.sides.length && Math.hypot(x + dx, z + dz) > this.R) {
      const a = dx * dx + dz * dz,
        b = x * dx + z * dz,
        q = (-b + Math.sqrt(Math.max(0, b * b - a * (x * x + z * z - this.R * this.R)))) / a;
      if (q <= 1) t = Math.max(0, q);
    }
    for (const b of this.tall) t = Math.min(t, hitBox(b, x, z, dx, dz));
    return t;
  }
  sees(x, z, x2, z2) {
    return this.ray(x, z, x2 - x, z2 - z) > 1;
  }
  // rører en bot, der står her, en høj væg eller burets tremmer?
  touches(x, z, r = RULES.radius - 0.05) {
    if (this.out(x, z) > this.R - r) return true;
    return this.tall.some((b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2)) < r);
  }
  // skubber en bot ud af vægge. Giver gulvets højde under den
  push(b) {
    const r = RULES.radius;
    let floor = 0,
      hit = false;
    for (let k = 0; k < 2; k++) {
      for (const q of this.map.boxes) {
        const px = b.x - q.x,
          pz = b.z - q.z,
          hw = q.w / 2,
          hd = q.d / 2,
          dx = px - Math.max(-hw, Math.min(hw, px)),
          dz = pz - Math.max(-hd, Math.min(hd, pz)),
          l = dx * dx + dz * dz;
        if (l >= r * r) continue;
        if (q.low && b.y >= q.h - 0.12) {
          floor = Math.max(floor, q.h);
          continue;
        }
        hit = true;
        if (l > 1e-9) {
          const d = Math.sqrt(l);
          b.x += (dx / d) * (r - d);
          b.z += (dz / d) * (r - d);
        } else if (hw - Math.abs(px) < hd - Math.abs(pz)) b.x = q.x + (px < 0 ? -1 : 1) * (hw + r);
        else b.z = q.z + (pz < 0 ? -1 : 1) * (hd + r);
      }
    }
    const l = Math.hypot(b.x, b.z),
      m = this.R - r;
    for (const [nx, nz] of this.sides) {
      const over = nx * b.x + nz * b.z - m;
      if (over > 0) {
        b.x -= nx * over;
        b.z -= nz * over;
      }
    }
    if (!this.sides.length && l > m) {
      b.x *= m / l;
      b.z *= m / l;
    }
    b.bumped = hit;
    return floor;
  }
  free(x, z) {
    const s = this.cell(x, z);
    if (!this.shut[s]) return s;
    const n = this.n,
      si = s % n,
      sj = (s / n) | 0;
    for (let r = 1; r < n; r++) {
      let best = -1,
        bd = 1e9;
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const a = si + i,
            b = sj + j;
          if (a < 0 || b < 0 || a >= n || b >= n || this.shut[b * n + a]) continue;
          const [px, pz] = this.at(a, b),
            d = Math.hypot(px - x, pz - z);
          if (d < bd) {
            bd = d;
            best = b * n + a;
          }
        }
      if (best >= 0) return best;
    }
    return s;
  }
  freePoint(x, z) {
    if (!this.blocked(x, z)) return [x, z];
    const c = this.free(x, z);
    return this.at(c % this.n, (c / this.n) | 0);
  }
  // kan man gå lige derhen?
  walk(x, z, x2, z2) {
    const l = Math.hypot(x2 - x, z2 - z),
      k = Math.ceil(l / 0.4);
    for (let i = 1; i <= k; i++) if (this.shut[this.cell(x + ((x2 - x) * i) / k, z + ((z2 - z) * i) / k)]) return false;
    return true;
  }
  // korteste vej uden om alt (A*), som en liste af punkter
  path(x, z, x2, z2) {
    const n = this.n,
      s = this.free(x, z),
      e = this.free(x2, z2),
      ei = e % n,
      ej = (e / n) | 0,
      run = ++this.run,
      { cost, from, mark, shut } = this,
      heap = [],
      far = (c) => {
        const a = Math.abs((c % n) - ei),
          b = Math.abs(((c / n) | 0) - ej);
        return Math.max(a, b) + 0.414 * Math.min(a, b);
      };
    const put = (c, f) => {
      let i = heap.length;
      heap.push([f, c]);
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= f) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ; ) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= heap[i][0]) break;
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return top;
    };
    mark[s] = run;
    cost[s] = 0;
    from[s] = -1;
    put(s, far(s));
    let found = false;
    while (heap.length) {
      const [f, c] = pop();
      if (c === e) {
        found = true;
        break;
      }
      if (f > cost[c] + far(c) + 1e-3) continue;
      const i = c % n,
        j = (c / n) | 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= n || j + b >= n) continue;
          const q = c + a + b * n;
          if (shut[q] || (a && b && (shut[c + a] || shut[c + b * n]))) continue;
          const g = cost[c] + (a && b ? 1.414 : 1);
          if (mark[q] !== run || g < cost[q] - 1e-4) {
            mark[q] = run;
            cost[q] = g;
            from[q] = c;
            put(q, g + far(q));
          }
        }
    }
    if (!found) return [];
    const L = [];
    for (let c = e; c >= 0; c = from[c]) L.push(this.at(c % n, (c / n) | 0));
    L.reverse();
    const out = [];
    let at = [x, z];
    for (let i = 0; i < L.length; ) {
      let j = i;
      for (let step = 1; j + step < L.length && this.walk(...at, ...L[j + step]); ) j += step;
      out.push((at = L[j]));
      i = j + 1;
    }
    return out;
  }
}

// n tilfældige, frie steder på banen med mindst gap meter imellem. Er der ikke plads, bliver afstanden mindre
export function scattered(world, rnd, n, gap) {
  const L = [],
    far = world.map.far;
  for (let tries = 1; L.length < n; tries++) {
    if (tries % 200 === 0) gap *= 0.8;
    const x = rnd.in(-far, far),
      z = rnd.in(-far, far);
    if (!world.blocked(x, z, 1.2) && L.every((p) => Math.hypot(p.x - x, p.z - z) >= gap)) L.push({ x, z });
  }
  return L;
}

// Landingspladserne: én til hver bot, i udkanten af banen og med præcis lige langt imellem dem
export function spawnsOf(world, n) {
  const ring = (r, turn) => Array.from({ length: n }, (_, i) => ({ x: Math.cos(((i + turn) / n) * Math.PI * 2) * r, z: Math.sin(((i + turn) / n) * Math.PI * 2) * r }));
  for (let r = world.R - 4; r > world.R - 14; r -= 0.5)
    for (let k = 0; k < 24; k++) {
      const L = ring(r, k / 24);
      if (L.every((p) => !world.blocked(p.x, p.z, 1.2))) return L;
    }
  return ring(world.R - 2, 0);
}
