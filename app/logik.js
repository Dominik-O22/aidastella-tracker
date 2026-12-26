// Reine Rechenlogik ohne Browser, damit sie sich testen lässt (tools/logik.test.mjs).

const RAD = Math.PI / 180;
const MINUTE = 60_000;

/** Älter als das zeigt ein Funksignal nicht mehr, wo das Schiff jetzt ist. */
export const FRISCH = 90 * MINUTE;
const AM_HAFEN_KM = 25;

export function km([lat1, lon1], [lat2, lon2]) {
  const h = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function kurs([lat1, lon1], [lat2, lon2]) {
  const d = (lon2 - lon1) * RAD;
  const y = Math.sin(d) * Math.cos(lat2 * RAD);
  const x = Math.cos(lat1 * RAD) * Math.sin(lat2 * RAD) - Math.sin(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos(d);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** Punkte mit der bis dahin zurückgelegten Entfernung in km. */
export function strecke(punkte) {
  let summe = 0;
  return punkte.map((p, i) => ({ p, km: (summe += i ? km(punkte[i - 1], p) : 0) }));
}

export const laenge = (s) => s.at(-1).km;

/** Punkt und Fahrtrichtung bei einem Anteil von 0 bis 1 der Strecke. */
export function punktAuf(s, anteil) {
  const ziel = laenge(s) * Math.min(1, Math.max(0, anteil));
  const i = Math.max(1, s.findIndex((q) => q.km >= ziel));
  const a = s[i - 1], b = s[i];
  const t = b.km > a.km ? (ziel - a.km) / (b.km - a.km) : 0;
  return { pos: [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t], kurs: kurs(a.p, b.p) };
}

/** Teilt einen Weg an der Stelle, die pos am nächsten liegt: [gefahren, noch vor uns]. */
export function teilen(punkte, pos) {
  const s = strecke(punkte);
  let bester = 0, min = Infinity;
  for (let i = 0; i <= 400; i++) {
    const d = km(punktAuf(s, i / 400).pos, pos);
    if (d < min) { min = d; bester = (i / 400) * laenge(s); }
  }
  // Punkte dicht am Schiff weglassen, sonst macht die Linie einen Haken, wenn es neben dem Weg fährt.
  return [
    [...s.filter((q, i) => i === 0 || q.km < bester - 1.5 * min).map((q) => q.p), pos],
    [pos, ...s.filter((q, i) => i === s.length - 1 || q.km > bester + 1.5 * min).map((q) => q.p)],
  ];
}

const zone = (iso) => iso.slice(-6);
const danach = (haefen, i) => (i + 1 < haefen.length ? i + 1 : -1);

/** Was das Schiff laut Fahrplan gerade tut. i = letzter oder aktueller Hafen, naechster = -1 am Ende. */
export function lautFahrplan(haefen, routen, jetzt) {
  const letzter = haefen.length - 1;
  if (jetzt < Date.parse(haefen[0].an)) return { art: 'davor', pos: haefen[0].pos, i: -1, naechster: 0, zone: zone(haefen[0].an) };
  if (jetzt > Date.parse(haefen[letzter].ab)) return { art: 'danach', pos: haefen[letzter].pos, i: letzter, naechster: -1, zone: zone(haefen[letzter].ab) };

  const i = haefen.findLastIndex((h) => Date.parse(h.an) <= jetzt);
  const h = haefen[i];
  if (jetzt <= Date.parse(h.ab)) return { art: 'hafen', pos: h.pos, i, naechster: danach(haefen, i), zone: zone(h.an) };

  const ziel = haefen[i + 1];
  const anteil = (jetzt - Date.parse(h.ab)) / (Date.parse(ziel.an) - Date.parse(h.ab));
  return {
    art: 'see', i, naechster: i + 1,
    ...punktAuf(strecke(routen[`${h.id}-${ziel.id}`]), anteil),
    zone: zone(anteil < 0.5 ? h.ab : ziel.an),
  };
}

/**
 * Fahrplan und letztes Funksignal zusammenführen.
 * funk: { pos: [lat, lon], zeit: ms, knoten, kurs } oder null
 */
export function lage(haefen, routen, funk, jetzt) {
  const plan = lautFahrplan(haefen, routen, jetzt);
  if (!funk || jetzt - funk.zeit > FRISCH) return { ...plan, live: false, abweichung: false };

  const echt = { ...plan, pos: funk.pos, kurs: funk.kurs ?? plan.kurs, live: true, abweichung: false };
  if (plan.art === 'davor' || plan.art === 'danach') return echt;

  // Früher angekommen oder später abgefahren als geplant?
  const nahe = (i) => i >= 0 && km(haefen[i].pos, funk.pos) < AM_HAFEN_KM;
  const hier = [plan.i, plan.naechster].find(nahe);
  if ((funk.knoten ?? 0) < 1 && hier !== undefined) {
    return { ...echt, art: 'hafen', i: hier, naechster: danach(haefen, hier), zone: zone(haefen[hier].an) };
  }
  if (plan.art === 'hafen' && !nahe(plan.i)) return { ...echt, art: 'see', abweichung: true };
  return echt;
}

/** Date, dessen UTC-Felder die Ortszeit bei einem Versatz wie "+07:00" zeigen. */
export function ortszeit(versatz, zeit) {
  const [, v, h, m] = versatz.match(/([+-])(\d\d):(\d\d)/);
  return new Date(zeit + (v === '-' ? -1 : 1) * (h * 60 + +m) * MINUTE);
}

/** Kalendertage zwischen zwei Daten der Form JJJJ-MM-TT. */
export const tageZwischen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
