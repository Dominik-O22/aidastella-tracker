import { schiff, reise, haefen } from './fahrplan.js';
import { routen } from './routen.js';
import { lage, ortszeit, tageZwischen, teilen } from './logik.js';

const L = window.L;
const $ = (id) => document.getElementById(id);
const KNOTEN = 1.852;

// Zum Ausprobieren: ?zeit=2027-01-14T12:00+08:00 zeigt die App zu einem anderen Zeitpunkt.
const probe = Date.parse(new URLSearchParams(location.search).get('zeit')?.replace(' ', '+'));
const versatz = Number.isNaN(probe) ? 0 : probe - Date.now();
const jetzt = () => Date.now() + versatz;

/* ---------- Zeiten in Worten ---------- */

const alsOrt = (optionen) => new Intl.DateTimeFormat('de-DE', { ...optionen, timeZone: 'UTC' });
const F = {
  uhr: alsOrt({ hour: 'numeric', minute: '2-digit' }),
  tag: alsOrt({ weekday: 'long' }),
  tagDatum: alsOrt({ weekday: 'long', day: 'numeric', month: 'long' }),
  kurz: alsOrt({ weekday: 'short', day: 'numeric', month: 'short' }),
};
const beiUns = (optionen) => new Intl.DateTimeFormat('de-DE', { ...optionen, timeZone: 'Europe/Berlin' });
const HIER = {
  uhr: beiUns({ hour: 'numeric', minute: '2-digit' }),
  tag: beiUns({ weekday: 'long' }),
  tagDatum: beiUns({ weekday: 'long', day: 'numeric', month: 'long' }),
  iso: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }),
};

/** "Sonntag, 27. Dezember, um 8:00 Uhr Ortszeit (bei uns 2:00 Uhr)" */
function zeitpunkt(iso) {
  const ms = Date.parse(iso), dort = ortszeit(iso.slice(-6), ms);
  const andererTag = F.tag.format(dort) !== HIER.tag.format(ms) ? `${HIER.tag.format(ms)}, ` : '';
  return `${F.tagDatum.format(dort)}, um ${F.uhr.format(dort)} Uhr Ortszeit (bei uns ${andererTag}${HIER.uhr.format(ms)} Uhr)`;
}

function vorKurzem(ms) {
  const tage = tageZwischen(HIER.iso.format(ms), HIER.iso.format(jetzt()));
  const tag = ['heute', 'gestern'][tage] ?? `am ${HIER.tagDatum.format(ms)}`;
  return `${tag} um ${HIER.uhr.format(ms)} Uhr`;
}

const wo = (h) => h.wo ?? `in ${h.name}`;
const wohin = (h) => h.wohin ?? `nach ${h.name}`;

/* ---------- Funksignal ---------- */

const SPEICHER = 'letztes-funksignal';
let funk = null;
let netz = true;
try { funk = JSON.parse(localStorage.getItem(SPEICHER)); } catch { /* ohne Speicher geht es auch */ }

async function funkHolen() {
  if (versatz) return;
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), 15_000);
  try {
    const antwort = await fetch(`https://ais.openwaters.io/v1/vessels/${schiff.mmsi}`, { signal: abbruch.signal });
    netz = true;
    if (!antwort.ok) return;
    const { geometry, properties: p } = await antwort.json();
    const zeit = Date.parse(p?.seen);
    if (!geometry || !zeit || (funk && zeit <= funk.zeit)) return;
    const [lon, lat] = geometry.coordinates;
    funk = { pos: [lat, lon], zeit, knoten: p.sog, kurs: p.heading ?? p.cog, quelle: p.source };
    try { localStorage.setItem(SPEICHER, JSON.stringify(funk)); } catch { /* siehe oben */ }
  } catch {
    netz = false;
  } finally {
    clearTimeout(uhr);
    zeigen();
  }
}

/* ---------- Welche Häfen gerade interessieren ---------- */

const tagVon = (iso) => iso.slice(0, 10);
const abschnitte = [
  { titel: 'Bis zur Abreise', drin: (h) => tagVon(h.ab) < reise.von },
  { titel: 'Die Reise', drin: (h) => tagVon(h.ab) >= reise.von && tagVon(h.an) <= reise.bis },
  { titel: 'So fährt das Schiff weiter', drin: (h) => tagVon(h.an) > reise.bis },
].map((a) => ({ ...a, haefen: haefen.filter(a.drin) }));

function phase() {
  const heute = HIER.iso.format(jetzt());
  return heute < reise.von ? 'vorher' : heute <= reise.bis ? 'reise' : 'nachher';
}
const sichtbar = () => ({ vorher: abschnitte.slice(0, 2), reise: abschnitte.slice(1, 2), nachher: abschnitte.slice(2) })[phase()];

/* ---------- Karte ---------- */

const farbe = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
const karte = L.map('karte', {
  zoomControl: false, attributionControl: false, zoomSnap: 0.5, minZoom: 3, maxZoom: 9,
  maxBounds: [[-44, 81], [39, 149]], maxBoundsViscosity: 1, renderer: L.canvas({ padding: 0.4 }),
}).setView([10, 108], 4);
L.control.zoom({ position: 'topright', zoomInTitle: 'Näher heran', zoomOutTitle: 'Weiter weg' }).addTo(karte);
karte.createPane('land').style.zIndex = 250;
karte.createPane('namen').style.zIndex = 350;
const landRenderer = L.canvas({ pane: 'land', padding: 0.4 });

const namen = [
  ['staat', [15.9, 101.3], 'Thailand'], ['staat', [4.4, 102.2], 'Malaysia'], ['staat', [13.6, 108.0], 'Vietnam'],
  ['staat nah', [12.7, 104.9], 'Kambodscha'], ['staat', [24.8, 111.5], 'China'], ['staat nah', [23.75, 121.0], 'Taiwan'],
  ['staat', [7.8, 125.0], 'Philippinen'], ['staat', [0.2, 101.4], 'Sumatra'], ['staat', [0.6, 114.0], 'Borneo'],
  ['staat', [-7.35, 109.4], 'Java'], ['staat', [-25, 122], 'Australien'], ['staat nah', [20.5, 96.2], 'Myanmar'],
  ['meer', [13.8, 113.8], 'Südchinesisches<br>Meer'], ['meer nah', [9.6, 102.4], 'Golf von<br>Thailand'],
  ['meer nah', [8.6, 95.6], 'Andamanensee'], ['meer', [-14, 107], 'Indischer<br>Ozean'], ['meer nah', [8.2, 120.2], 'Sulusee'],
];
for (const [art, pos, text] of namen) {
  L.marker(pos, { pane: 'namen', interactive: false, keyboard: false, icon: L.divIcon({ className: `name ${art}`, html: text, iconSize: [140, 34] }) }).addTo(karte);
}

const saumBreite = () => (karte.getZoom() < 5 ? 5 : 14);

async function landLaden() {
  const [land, grenzen] = await Promise.all(['land.json', 'grenzen.json'].map((d) => fetch(d).then((r) => r.json())));
  const schicht = (daten, style) => L.geoJSON(daten, { style: { interactive: false, ...style }, pane: 'land', renderer: landRenderer, interactive: false }).addTo(karte);
  const saum = schicht(land, { color: farbe('flach'), weight: saumBreite(), fill: false, lineJoin: 'round' }); // Flachwasser
  karte.on('zoomend', () => saum.setStyle({ weight: saumBreite() }));
  schicht(land, { color: farbe('kueste'), weight: 1, fillColor: farbe('land'), fillOpacity: 1 });
  schicht(grenzen, { color: farbe('kueste'), weight: 1, dashArray: '4 4', opacity: 0.7, fill: false });
}

const wege = L.layerGroup().addTo(karte);
const orte = L.layerGroup().addTo(karte);
const schiffMarker = L.marker([0, 0], {
  zIndexOffset: 1000, interactive: false, keyboard: false,
  icon: L.divIcon({
    className: 'schiff', iconSize: [44, 44],
    html: `<svg viewBox="0 0 44 44" width="44" height="44"><path d="M22 2c5 6 7.500 12 7.500 18v18q0 3-3 3h-9q-3 0-3-3V20C14.500 14 17 8 22 2z" fill="${farbe('magenta')}" stroke="#fff" stroke-width="2.500"/><path d="M18.500 21h7M18.500 27h7M18.500 33h7" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`,
  }),
});

let selbstBewegt = false;
let gezeichnet = '';
karte.on('dragstart', () => { selbstBewegt = true; });
karte.on('zoomend', () => karte.getContainer().classList.toggle('uebersicht', karte.getZoom() < 5));

function karteZeichnen(l) {
  schiffMarker.setLatLng(l.pos).addTo(karte);
  schiffMarker.getElement().firstElementChild.style.transform = `rotate(${l.kurs ?? 0}deg)`;

  const schluessel = [phase(), l.art, l.i, l.naechster, ...l.pos].join();
  if (schluessel === gezeichnet) return;
  gezeichnet = schluessel;
  wege.clearLayers();
  orte.clearLayers();

  const magenta = farbe('magenta');
  const linie = (punkte, gefahren) => punkte.length > 1 && L.polyline(punkte, {
    color: magenta, interactive: false, weight: gefahren ? 5 : 3, opacity: gefahren ? 1 : 0.75, dashArray: gefahren ? null : '2 8',
  }).addTo(wege);

  const zeigen = sichtbar().flatMap((a) => a.haefen);
  const ab = haefen.indexOf(zeigen[0]), bis = haefen.indexOf(zeigen.at(-1));
  for (let i = Math.max(0, Math.min(ab, l.art === 'see' ? l.i : ab)); i < bis; i++) {
    const punkte = routen[`${haefen[i].id}-${haefen[i + 1].id}`];
    if (l.art === 'see' && i === l.i && !l.abweichung) {
      const [vorher, nachher] = teilen(punkte, l.pos);
      linie(vorher, true);
      linie(nachher, false);
    } else linie(punkte, i < l.i);
  }

  const schonDa = new Set();
  for (const h of [haefen[l.naechster], ...zeigen]) {
    if (!h || schonDa.has(h.name)) continue;
    schonDa.add(h.name);
    const wichtig = h === haefen[l.naechster] || (l.art === 'hafen' && h.name === haefen[l.i].name);
    L.circleMarker(h.pos, { radius: 7, color: magenta, weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false })
      .bindTooltip(h.name, { permanent: true, direction: 'right', offset: [8, 0], className: `ort${wichtig ? ' wichtig' : ''}` })
      .addTo(orte);
  }
}

function zumSchiff(sanft = true) {
  selbstBewegt = false;
  const l = jetzigeLage();
  const ziel = [l.pos];
  if (l.art === 'see') ziel.push(haefen[l.naechster].pos, haefen[l.i]?.pos ?? l.pos);
  karte.flyToBounds(L.latLngBounds(ziel), { paddingTopLeft: [50, 60], paddingBottomRight: [100, 80], maxZoom: 7, animate: sanft && ruhigIstNicht(), duration: 0.8 });
}

function ganzeReise() {
  selbstBewegt = true;
  const punkte = (phase() === 'nachher' ? abschnitte[2] : abschnitte[1]).haefen.map((h) => h.pos);
  karte.flyToBounds(L.latLngBounds(punkte), { paddingTopLeft: [20, 20], paddingBottomRight: [70, 70], animate: ruhigIstNicht(), duration: 0.8 });
}

const ruhigIstNicht = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Text ---------- */

const jetzigeLage = () => lage(haefen, routen, versatz ? null : funk, jetzt());

function setzen(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function texte(l) {
  const n = haefen[l.naechster], hier = haefen[l.i], name = `Die ${schiff.name}`;
  let titel, naechstes = '', hinweis = '';

  if (l.art === 'hafen') {
    titel = `${name} liegt ${wo(hier)}`;
    naechstes = n ? `Abfahrt ${wohin(n)}: ${zeitpunkt(hier.ab)}.` : '';
  } else if (l.art === 'see' && l.abweichung) {
    titel = `${name} ist auf See`;
    hinweis = `Laut Fahrplan läge sie jetzt ${wo(hier)}. Vielleicht ist sie später dran, oder die Route wurde geändert.`;
  } else if (l.art === 'see') {
    titel = `${name} fährt ${wohin(n)}`;
    naechstes = `Ankunft: ${zeitpunkt(n.an)}.`;
  } else if (l.art === 'davor') {
    titel = `${name} fährt ${wohin(n)}`;
    naechstes = `Ankunft: ${zeitpunkt(n.an)}.`;
  } else {
    titel = l.live ? `Hier ist die ${schiff.name}` : `Der Fahrplan ist zu Ende`;
    naechstes = 'Für die Zeit danach ist kein Fahrplan hinterlegt.';
  }
  setzen('titel', titel);
  setzen('naechstes', naechstes);
  setzen('hinweis', hinweis);
  $('hinweis').hidden = !hinweis;

  let quelle;
  if (versatz) quelle = `Probeansicht für ${HIER.tagDatum.format(jetzt())}, ${HIER.uhr.format(jetzt())} Uhr`;
  else if (l.live) {
    quelle = `Position per Funk empfangen, ${vorKurzem(funk.zeit)}.`;
    if (l.art !== 'hafen' && funk.knoten >= 1) quelle += ` Tempo: ${Math.round(funk.knoten * KNOTEN)} km/h.`;
  } else {
    quelle = 'Position nach Fahrplan geschätzt.';
    if (funk) quelle += ` Letztes Funksignal ${vorKurzem(funk.zeit)}.`;
  }
  if (!netz) quelle += ' Gerade keine Verbindung zum Internet.';
  setzen('quelle', quelle);
  $('quelle').classList.toggle('live', l.live);

  const ms = jetzt(), dort = ortszeit(l.zone, ms);
  setzen('uhr-schiff', F.uhr.format(dort));
  setzen('tag-schiff', F.tag.format(dort));
  setzen('uhr-hier', HIER.uhr.format(ms));
  setzen('tag-hier', HIER.tag.format(ms));

  const heute = HIER.iso.format(ms), noch = tageZwischen(heute, reise.von);
  setzen('countdown', {
    vorher: noch === 1 ? 'Morgen beginnt die Reise.' : `Noch ${noch} Tage, dann beginnt die Reise.`,
    reise: `Reisetag ${1 - noch} von ${tageZwischen(reise.von, reise.bis) + 1}`,
    nachher: 'Die Reise ist zu Ende.',
  }[phase()]);
}

function planZeichnen(l) {
  const zeile = (h) => {
    const i = haefen.indexOf(h), an = ortszeit(h.an.slice(-6), Date.parse(h.an)), ab = ortszeit(h.ab.slice(-6), Date.parse(h.ab));
    const mehrtaegig = tagVon(h.an) !== tagVon(h.ab);
    const li = document.createElement('li');
    const da = l.art === 'hafen' && i === l.i;
    li.className = da ? 'jetzt' : i <= l.i && !(l.abweichung && i === l.i) ? 'vorbei' : '';
    const knopf = document.createElement('button');
    knopf.type = 'button';
    const teil = (tag, klasse, text) => { const e = document.createElement(tag); e.className = klasse; e.textContent = text; return e; };
    const rechts = document.createElement('span');
    rechts.append(
      teil('strong', '', h.name),
      teil('span', 'land', h.land === h.name ? '' : h.land),
      teil('span', '', mehrtaegig
        ? `${F.uhr.format(an)} Uhr bis ${F.tag.format(ab)}, ${F.uhr.format(ab)} Uhr`
        : `${F.uhr.format(an)} bis ${F.uhr.format(ab)} Uhr`),
    );
    if (h.hinweis) rechts.append(teil('span', 'marke', h.hinweis));
    if (da) rechts.append(teil('span', 'marke', 'Hier ist das Schiff'));
    else if (i === l.naechster) rechts.append(teil('span', 'marke', 'Nächster Hafen'));
    knopf.append(teil('span', 'wann', F.kurz.format(an).replace(',', '')), rechts);
    knopf.addEventListener('click', () => {
      selbstBewegt = true;
      karte.flyTo(h.pos, 7, { animate: ruhigIstNicht(), duration: 0.8 });
      $('karte').scrollIntoView({ behavior: ruhigIstNicht() ? 'smooth' : 'auto', block: 'center' });
    });
    li.append(knopf);
    return li;
  };

  const schluessel = [phase(), l.art, l.i, l.naechster, l.abweichung].join();
  if ($('plan').dataset.stand === schluessel) return;
  $('plan').dataset.stand = schluessel;
  $('plan').replaceChildren(...sichtbar().filter((a) => a.haefen.length).flatMap((a) => {
    const h2 = document.createElement('h2'), ol = document.createElement('ol');
    h2.textContent = a.titel;
    ol.append(...a.haefen.map(zeile));
    return [h2, ol];
  }));
}

function zeigen() {
  const l = jetzigeLage();
  texte(l);
  planZeichnen(l);
  karteZeichnen(l);
  if (!selbstBewegt && !karte.getBounds().pad(-0.1).contains(l.pos)) zumSchiff();
}

/* ---------- Start ---------- */

$('vesselfinder').href = `https://www.vesselfinder.com/vessels/details/${schiff.imo}`;
$('zum-schiff').addEventListener('click', () => zumSchiff());
$('ganze-reise').addEventListener('click', ganzeReise);

zeigen();
zumSchiff(false);
landLaden();
funkHolen();
setInterval(zeigen, 20_000);
setInterval(() => { if (!document.hidden) funkHolen(); }, 120_000);

let weg = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { weg = Date.now(); return; }
  funkHolen();
  if (Date.now() - weg > 600_000) zumSchiff(false); // nach längerer Pause wieder das Schiff zeigen
});
addEventListener('online', funkHolen);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
