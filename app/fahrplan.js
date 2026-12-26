// Hier darf von Hand geändert werden. Zeiten sind Ortszeiten im Hafen,
// "+07:00" ist der Abstand zur Weltzeit (Deutschland im Winter: +01:00).
// Kommt ein Hafen dazu oder fällt einer weg: danach "npm run routen" laufen lassen.

export const schiff = { name: 'AIDAstella', mmsi: 247322800, imo: 9601132 };

// Wann die Reise der Familie beginnt und endet (für "noch 9 Tage" und "Reisetag 5 von 22").
export const reise = { von: '2027-01-04', bis: '2027-01-25' };

// hinweis erscheint in der Hafenliste unter den Uhrzeiten.
// wo/wohin nur, wenn "in Penang" oder "nach Penang" nicht passt.
export const haefen = [
  { id: 'penang', name: 'Penang', land: 'Malaysia', pos: [5.418, 100.347], an: '2026-12-26T10:00+08:00', ab: '2026-12-26T18:30+08:00' },
  { id: 'phuket', name: 'Phuket', wo: 'vor Phuket', land: 'Thailand', pos: [7.82, 98.42], an: '2026-12-27T08:00+07:00', ab: '2026-12-27T18:30+07:00' },
  { id: 'langkawi', name: 'Langkawi', wo: 'vor Langkawi', land: 'Malaysia', pos: [6.262, 99.73], an: '2026-12-28T09:00+08:00', ab: '2026-12-28T17:00+08:00' },
  { id: 'portklang', name: 'Port Klang', land: 'Malaysia', pos: [2.975, 101.345], an: '2026-12-29T10:00+08:00', ab: '2026-12-29T20:00+08:00' },
  { id: 'singapur1', name: 'Singapur', land: 'Singapur', pos: [1.267, 103.862], an: '2026-12-30T11:00+08:00', ab: '2027-01-01T03:00+08:00' },
  { id: 'laemchabang', name: 'Laem Chabang', land: 'Thailand, bei Bangkok', hinweis: 'Boarding am Montag, 4. Januar', pos: [13.08, 100.88], an: '2027-01-03T09:00+07:00', ab: '2027-01-05T16:00+07:00' },
  { id: 'phumy', name: 'Phu My', land: 'Vietnam, bei Ho-Chi-Minh-Stadt', pos: [10.54, 107.03], an: '2027-01-07T08:00+07:00', ab: '2027-01-07T19:00+07:00' },
  { id: 'danang', name: 'Da Nang', land: 'Vietnam', pos: [16.123, 108.215], an: '2027-01-09T08:00+07:00', ab: '2027-01-10T14:00+07:00' },
  { id: 'halong', name: 'Halong-Bucht', wo: 'in der Halong-Bucht', wohin: 'in die Halong-Bucht', land: 'Vietnam', pos: [20.95, 107.05], an: '2027-01-11T10:00+07:00', ab: '2027-01-12T18:00+07:00' },
  { id: 'hongkong', name: 'Hongkong', land: 'China', pos: [22.306, 114.213], an: '2027-01-14T08:00+08:00', ab: '2027-01-14T21:00+08:00' },
  { id: 'keelung', name: 'Keelung', land: 'Taiwan, bei Taipeh', pos: [25.133, 121.742], an: '2027-01-16T07:00+08:00', ab: '2027-01-16T16:00+08:00' },
  { id: 'kaohsiung', name: 'Kaohsiung', land: 'Taiwan', pos: [22.615, 120.285], an: '2027-01-17T08:30+08:00', ab: '2027-01-17T17:30+08:00' },
  { id: 'coron', name: 'Coron', wo: 'vor Coron', land: 'Philippinen', pos: [11.985, 120.205], an: '2027-01-19T10:30+08:00', ab: '2027-01-19T18:30+08:00' },
  { id: 'boracay', name: 'Boracay', wo: 'vor Boracay', land: 'Philippinen', pos: [11.965, 121.905], an: '2027-01-20T08:00+08:00', ab: '2027-01-20T17:00+08:00' },
  { id: 'palawan', name: 'Puerto Princesa', land: 'Philippinen, Insel Palawan', pos: [9.735, 118.73], an: '2027-01-21T10:00+08:00', ab: '2027-01-21T20:00+08:00' },
  { id: 'singapur2', name: 'Singapur', land: 'Singapur', pos: [1.267, 103.862], an: '2027-01-24T13:00+08:00', ab: '2027-01-26T13:00+08:00' },
  { id: 'jakarta', name: 'Jakarta', land: 'Indonesien', pos: [-6.1, 106.88], an: '2027-01-28T08:00+07:00', ab: '2027-01-28T17:00+07:00' },
  { id: 'fremantle', name: 'Fremantle', land: 'Australien, bei Perth', pos: [-32.05, 115.74], an: '2027-02-02T08:00+08:00', ab: '2027-02-03T17:00+08:00' },
  { id: 'geraldton', name: 'Geraldton', land: 'Australien', pos: [-28.775, 114.6], an: '2027-02-04T09:00+08:00', ab: '2027-02-04T18:00+08:00' },
  { id: 'broome', name: 'Broome', land: 'Australien', pos: [-18.0, 122.21], an: '2027-02-07T15:00+08:00', ab: '2027-02-08T18:00+08:00' },
  { id: 'darwin', name: 'Darwin', land: 'Australien', pos: [-12.47, 130.85], an: '2027-02-10T18:00+09:30', ab: '2027-02-12T20:00+09:30' },
  { id: 'bali', name: 'Bali', wo: 'vor Bali', land: 'Indonesien', pos: [-8.745, 115.21], an: '2027-02-15T09:00+08:00', ab: '2027-02-15T19:00+08:00' },
  { id: 'lombok', name: 'Lombok', wo: 'vor Lombok', land: 'Indonesien', pos: [-8.73, 116.06], an: '2027-02-16T07:00+08:00', ab: '2027-02-17T13:00+08:00' },
  { id: 'surabaya', name: 'Surabaya', land: 'Indonesien', pos: [-7.195, 112.733], an: '2027-02-18T07:30+07:00', ab: '2027-02-18T18:00+07:00' },
  { id: 'semarang', name: 'Semarang', land: 'Indonesien', pos: [-6.94, 110.425], an: '2027-02-19T07:30+07:00', ab: '2027-02-19T17:30+07:00' },
  { id: 'singapur3', name: 'Singapur', land: 'Singapur', pos: [1.267, 103.862], an: '2027-02-21T14:00+08:00', ab: '2027-02-23T18:00+08:00' },
];
