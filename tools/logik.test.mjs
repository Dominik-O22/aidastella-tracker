import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { haefen } from '../app/fahrplan.js';
import { routen } from '../app/routen.js';
import { km, laenge, lage, lautFahrplan, ortszeit, punktAuf, strecke, tageZwischen, teilen } from '../app/logik.js';

const t = (iso) => Date.parse(iso);
const id = (i) => haefen[i]?.id;
const auf = (iso, funk = null) => lage(haefen, routen, funk, t(iso));

test('Fahrplan ist lückenlos und zeitlich sortiert, jede Etappe hat einen Weg', () => {
  haefen.forEach((h, i) => {
    assert.ok(t(h.an) < t(h.ab), h.id);
    const n = haefen[i + 1];
    if (!n) return;
    assert.ok(t(h.ab) < t(n.an), h.id);
    const weg = routen[`${h.id}-${n.id}`];
    assert.deepEqual([weg[0], weg.at(-1)], [h.pos, n.pos]);
  });
});

test('Hafen, See und Ränder des Fahrplans', () => {
  assert.equal(id(auf('2027-01-14T12:00+08:00').i), 'hongkong');
  assert.equal(auf('2027-01-14T12:00+08:00').art, 'hafen');
  const see = auf('2027-01-15T12:00+08:00');
  assert.deepEqual([see.art, id(see.i), id(see.naechster)], ['see', 'hongkong', 'keelung']);
  assert.equal(auf('2026-12-20T12:00Z').art, 'davor');
  assert.equal(auf('2027-03-01T12:00Z').art, 'danach');
  assert.equal(auf('2027-02-22T12:00+08:00').naechster, -1);
});

test('Das Schiff springt nie: höchstens 21 Knoten über den ganzen Fahrplan', () => {
  let vorher = null;
  for (let ms = t(haefen[0].an); ms <= t(haefen.at(-1).ab); ms += 10 * 60_000) {
    const { pos } = lautFahrplan(haefen, routen, ms);
    if (vorher) assert.ok(km(vorher, pos) <= (21 * 1.852) / 6, new Date(ms).toISOString());
    vorher = pos;
  }
});

test('Kein Seeweg führt über Land (außer direkt am Hafen)', () => {
  const daten = JSON.parse(readFileSync(new URL('../app/land.json', import.meta.url)));
  const polygone = (daten.features ?? daten.geometries).map((f) => f.geometry ?? f)
    .flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates))
    .map((ringe) => ({ ringe, lon: ringe[0].map((p) => p[0]), lat: ringe[0].map((p) => p[1]) }))
    .map(({ ringe, lon, lat }) => ({ ringe, w: Math.min(...lon), e: Math.max(...lon), s: Math.min(...lat), n: Math.max(...lat) }));
  const anLand = ([lat, lon]) => polygone.some(({ ringe, w, e, s, n }) => {
    if (lon < w || lon > e || lat < s || lat > n) return false;
    let innen = false;
    for (const ring of ringe) for (let i = 1; i < ring.length; i++) {
      const [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
      if ((y1 > lat) !== (y2 > lat) && lon < x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1)) innen = !innen;
    }
    return innen;
  });
  const treffer = [];
  for (const [name, weg] of Object.entries(routen)) {
    const s = strecke(weg);
    for (let d = 0; d < laenge(s); d += 2) {
      const { pos } = punktAuf(s, d / laenge(s));
      if (Math.min(km(pos, weg[0]), km(pos, weg.at(-1))) > 40 && anLand(pos)) treffer.push(`${name} ${pos.map((v) => v.toFixed(2))}`);
    }
  }
  assert.deepEqual(treffer, []);
});

test('Frisches Funksignal gewinnt, altes wird ignoriert', () => {
  const wann = '2027-01-15T12:00+08:00', pos = [23.5, 118];
  assert.deepEqual(auf(wann, { pos, zeit: t(wann) - 60_000, knoten: 17 }).pos, pos);
  assert.equal(auf(wann, { pos, zeit: t(wann) - 30 * 3600_000, knoten: 17 }).live, false);
});

test('Verspätung und frühe Ankunft laut Funk', () => {
  const signal = (wann, hafen, knoten) => auf(wann, { pos: haefen.find((h) => h.id === hafen).pos, zeit: t(wann), knoten });
  const nochDa = signal('2027-01-14T22:00+08:00', 'hongkong', 0);
  assert.deepEqual([nochDa.art, id(nochDa.i), id(nochDa.naechster)], ['hafen', 'hongkong', 'keelung']);
  const schonDa = signal('2027-01-16T06:00+08:00', 'keelung', 0.1);
  assert.deepEqual([schonDa.art, id(schonDa.i), id(schonDa.naechster)], ['hafen', 'keelung', 'kaohsiung']);
  const woanders = auf('2027-01-14T12:00+08:00', { pos: [20, 112], zeit: t('2027-01-14T12:00+08:00'), knoten: 15 });
  assert.deepEqual([woanders.art, woanders.abweichung], ['see', true]);
});

test('Ortszeit und Tage', () => {
  assert.equal(ortszeit('+09:30', t('2027-02-10T08:30Z')).toISOString(), '2027-02-10T18:00:00.000Z');
  assert.equal(tageZwischen('2026-12-26', '2027-01-04'), 9);
});

test('Weg teilen', () => {
  const [a, b] = teilen([[0, 0], [0, 10]], [0.1, 4]);
  assert.deepEqual([a, b], [[[0, 0], [0.1, 4]], [[0.1, 4], [0, 10]]]);
});
