# Wo ist die AIDAstella?

Web-App (PWA) ohne Server und ohne Zugangsschlüssel. Alles, was online muss, liegt im Ordner `app/`.

## Online stellen

Jede Änderung auf `main` wird geprüft und automatisch veröffentlicht: https://dominik-o22.github.io/aidastella-tracker/

Der Ordner `app` läuft auch auf jedem anderen Webspace mit https.

## Auf dem Gerät einrichten

- iPhone/iPad (ab iOS 15.4): Adresse in Safari öffnen, Teilen, „Zum Home-Bildschirm“.
- Android: Adresse in Chrome öffnen, Menü, „App installieren“ oder „Zum Startbildschirm hinzufügen“.

Einmal mit Internet öffnen, danach startet die App auch offline.

## Ändern

- Reisedaten, Häfen, Uhrzeiten: `app/fahrplan.js`, geht auch direkt auf github.com.
- Neuer Hafen, weggefallener Hafen oder andere Reihenfolge: zusätzlich `npm run routen`.
- Prüfen: `npm test`.
- Vorschau für einen anderen Zeitpunkt: `?zeit=2027-01-14T12:00+08:00` an die Adresse hängen.

## Woher die Position kommt

Alle 2 Minuten fragt die App Open Waters AIS (Funksignale der Schiffe, an Land empfangen). Ist das letzte Signal
älter als 90 Minuten, zeigt sie die Position, die sich aus Fahrplan und Seeweg ergibt, und schreibt das dazu.

Fahrplan: Stand 26.12.2026, von 2kreuzfahrer.de, abgeglichen mit kreuzfahrt-ticket.de und cruisemapper.com.
