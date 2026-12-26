// Berechnet die Seewege zwischen den Häfen aus app/fahrplan.js und schreibt app/routen.js.
// A* auf einem Raster aus app/land.json. Landnähe kostet extra, damit die Linie Abstand hält.
import { readFileSync, writeFileSync } from 'node:fs';
import { haefen } from '../app/fahrplan.js';
import { strecke, laenge } from '../app/logik.js';

// Zwischenpunkte, wo der kürzeste Weg nicht der übliche Schifffahrtsweg ist.
const UEBER = {
  'halong-hongkong': [[17.7, 109.2], [18.6, 111.2]], // südlich um Hainan
  'jakarta-fremantle': [[-6.0, 105.75], [-6.8, 104.7]], // Sundastraße
};

const S = 0.04, W = 94, E = 136, SUED = -36, N = 28;
const nx = Math.round((E - W) / S), ny = Math.round((N - SUED) / S);
const zelle = ([lat, lon]) => Math.floor((lat - SUED) / S) * nx + Math.floor((lon - W) / S);
const X = (i) => i % nx, Y = (i) => Math.floor(i / nx);
const mitte = (i) => [SUED + (Y(i) + 0.5) * S, W + (X(i) + 0.5) * S];
const drin = (x, y) => x >= 0 && y >= 0 && x < nx && y < ny;

const abstand = new Uint8Array(nx * ny).fill(7); // Zellen bis zum Land, 7 = weit weg

const land = JSON.parse(readFileSync(new URL('../app/land.json', import.meta.url)));
const geometrien = (land.features ?? land.geometries).map((f) => f.geometry ?? f);
for (const ringe of geometrien.flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates))) {
  let unten = ny, oben = -1;
  for (const [lon, lat] of ringe.flat()) {
    const x = Math.floor((lon - W) / S), y = Math.floor((lat - SUED) / S);
    if (drin(x, y)) abstand[y * nx + x] = 0; // auch Inseln, die kleiner als eine Zelle sind
    unten = Math.min(unten, y); oben = Math.max(oben, y);
  }
  for (let y = Math.max(0, unten); y <= Math.min(ny - 1, oben); y++) {
    const lat = SUED + (y + 0.5) * S, schnitt = [];
    for (const ring of ringe) for (let i = 1; i < ring.length; i++) {
      const [x1, a] = ring[i - 1], [x2, b] = ring[i];
      if ((a > lat) !== (b > lat)) schnitt.push(x1 + ((lat - a) / (b - a)) * (x2 - x1));
    }
    schnitt.sort((a, b) => a - b);
    for (let k = 0; k + 1 < schnitt.length; k += 2) {
      const von = Math.max(0, Math.ceil((schnitt[k] - W) / S - 0.5));
      const bis = Math.min(nx - 1, Math.floor((schnitt[k + 1] - W) / S - 0.5));
      for (let x = von; x <= bis; x++) abstand[y * nx + x] = 0;
    }
  }
}

for (let d = 1; d <= 6; d++) {
  for (let i = 0; i < abstand.length; i++) {
    if (abstand[i] !== d - 1) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (drin(X(i) + dx, Y(i) + dy) && abstand[i + dy * nx + dx] === 7) abstand[i + dy * nx + dx] = d;
    }
  }
}
const AUFSCHLAG = [40, 4, 2, 1.2, 0.7, 0.4, 0.2, 0];

class Heap {
  a = [];
  push(e) {
    let i = this.a.push(e) - 1;
    for (let p; i && this.a[(p = (i - 1) >> 1)][0] > this.a[i][0]; i = p) this.tausch(i, p);
  }
  pop() {
    const oben = this.a[0], letzte = this.a.pop();
    if (this.a.length) {
      this.a[0] = letzte;
      for (let i = 0; ;) {
        let k = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < this.a.length && this.a[c][0] < this.a[k][0]) k = c;
        if (k === i) break;
        this.tausch(i, k); i = k;
      }
    }
    return oben;
  }
  tausch(i, k) { [this.a[i], this.a[k]] = [this.a[k], this.a[i]]; }
}

function suche(von, nach) {
  const start = zelle(von), ziel = zelle(nach);
  const weg = (i, j) => Math.hypot(X(i) - X(j), Y(i) - Y(j));
  const imHafen = (i) => Math.min(weg(i, start), weg(i, ziel)) * S < 0.35;
  const kosten = new Float64Array(nx * ny).fill(Infinity), her = new Int32Array(nx * ny).fill(-1), fertig = new Uint8Array(nx * ny);
  const heap = new Heap();
  kosten[start] = 0;
  heap.push([0, start]);
  while (heap.a.length) {
    const [, i] = heap.pop();
    if (i === ziel) break;
    if (fertig[i]) continue;
    fertig[i] = 1;
    const k = Math.cos((mitte(i)[0] * Math.PI) / 180);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || !drin(X(i) + dx, Y(i) + dy)) continue;
      const j = i + dy * nx + dx;
      if (fertig[j] || (abstand[j] === 0 && !imHafen(j))) continue; // nur Hafenbecken dürfen auf "Land" liegen
      const neu = kosten[i] + Math.hypot(dx * k, dy) * (1 + AUFSCHLAG[abstand[j]]);
      if (neu < kosten[j]) {
        kosten[j] = neu; her[j] = i;
        heap.push([neu + weg(j, ziel) * 0.8, j]);
      }
    }
  }
  if (her[ziel] < 0) throw new Error(`Kein Seeweg von ${von} nach ${nach}`);
  const zellen = [];
  for (let i = ziel; i >= 0; i = her[i]) zellen.unshift(i);
  return zellen;
}

// Zickzack glätten: geradeaus, solange die Linie nicht näher ans Land kommt als der gefundene Weg.
function glaetten(zellen) {
  const imHafen = (i) => [zellen[0], zellen.at(-1)].some((h) => Math.hypot(X(i) - X(h), Y(i) - Y(h)) * S < 0.35);
  const frei = (a, b) => {
    const p = zellen[a], q = zellen[b];
    const min = Math.min(...zellen.slice(a, b + 1).filter((i) => !imHafen(i)).map((i) => abstand[i]), 7);
    const n = Math.max(Math.abs(X(q) - X(p)), Math.abs(Y(q) - Y(p))) * 2;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(X(p) + ((X(q) - X(p)) * i) / n), y = Math.round(Y(p) + ((Y(q) - Y(p)) * i) / n);
      const c = y * nx + x;
      if (abstand[c] < (imHafen(c) ? Math.min(abstand[p], abstand[q]) : Math.max(1, min))) return false;
    }
    return true;
  };
  const ecken = [];
  for (let i = 0; i < zellen.length - 1;) {
    let j = Math.min(zellen.length - 1, i + 400);
    while (j > i + 1 && !frei(i, j)) j--;
    ecken.push(mitte(zellen[j])); i = j;
  }
  return ecken.slice(0, -1);
}

const zeilen = [];
for (let i = 0; i + 1 < haefen.length; i++) {
  const a = haefen[i], b = haefen[i + 1], name = `${a.id}-${b.id}`;
  const stationen = [a.pos, ...(UEBER[name] ?? []), b.pos];
  const weg = [a.pos];
  for (let k = 0; k + 1 < stationen.length; k++) weg.push(...glaetten(suche(stationen[k], stationen[k + 1])), stationen[k + 1]);
  zeilen.push(`  '${name}': ${JSON.stringify(weg.map((p) => p.map((v) => +v.toFixed(3))))},`);

  const sm = laenge(strecke(weg)) / 1.852, h = (Date.parse(b.an) - Date.parse(a.ab)) / 36e5, kn = sm / h;
  console.log(`${name.padEnd(24)}${sm.toFixed(0).padStart(5)} sm${h.toFixed(1).padStart(7)} h${kn.toFixed(1).padStart(6)} kn${kn > 21 ? '  <-- zu schnell: Fahrplan oder Weg prüfen' : ''}`);
}
writeFileSync(new URL('../app/routen.js', import.meta.url),
  `// Erzeugt von tools/routen.mjs, nicht von Hand ändern.\nexport const routen = {\n${zeilen.join('\n')}\n};\n`);
