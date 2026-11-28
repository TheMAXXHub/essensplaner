# 🍽️ Essensplaner

Familien-Webapp für Rezepte, Wochenplanung und Einkaufslisten. Läuft auf Handy, Rechner und
Tablet und lässt sich später ins Home-Assistant-Dashboard einbinden.

Konzept, Etappen und offene Fragen: [docs/KONZEPT.md](docs/KONZEPT.md)

## Was der MVP kann

- **Familienprofile** (Eltern/Kind, Emoji-Avatar, optionale PIN) und **Likes** auf Rezepten
- **Rezepte** anlegen, bearbeiten, löschen; Typ *Normal*, *Thermomix* oder *Airfryer*
- **Thermomix-Schritte** mit Zeit, Temperatur, Stufe, Linkslauf und Modus, angezeigt im
  Cookidoo-Stil, plus Text-Export zum Übernehmen in Cookidoo
- **Import per Link** von Chefkoch und den meisten Rezeptseiten (schema.org/Recipe)
- **Kategorien** frei anlegen, umbenennen, löschen und per Drag and Drop sortieren
- **Portionen umrechnen**
- **Wochenplan** mit Frühstück/Mittag/Abend, Drag and Drop (Maus und Touch) oder Tagesauswahl,
  Freitext-Einträge, Vorwoche kopieren
- **Einkaufslisten** je Laden (Aldi, Edeka …), eigene Kategorien, Artikel per Drag and Drop
  sortieren und zwischen Kategorien verschieben; die App merkt sich die Kategorie
- **Liste aus dem Wochenplan** mit Vorschau: Vorhandenes abwählen, Mengen anpassen, gleiche
  Zutaten werden zusammengefasst (g/kg, ml/l)
- **Live-Sync**: Abhaken im Laden ist sofort auf allen Geräten sichtbar
- **Kinderansicht** mit großen Bildern und großen 👍-Knöpfen
- **TM7**-Modi; beim Link-Import (z. B. Zaubertopf) werden Thermomix-Einstellungen im Text erkannt

## Starten

Voraussetzung: Node.js 22.5 oder neuer.

```bash
npm install
npm run dev        # Entwicklung: Oberfläche auf http://localhost:5173, API auf :3000
npm test           # Tests
npm run build && npm start   # Produktion auf http://localhost:3000
```

### Mit Docker

```bash
docker compose up -d --build
```

Die Datenbank liegt in `./data/essensplaner.db`. Zum Sichern genügt es, diese Datei zu kopieren.

### Einstellungen

Siehe `.env.example`. Mit `APP_ACCESS_CODE` lässt sich die App mit einem gemeinsamen Code schützen.
Zugangsdaten gehören nie ins Repository.

## Home Assistant

Der Essensplaner ist ein **Home-Assistant-Add-on** (Ordner `essensplaner/`, Ingress, erscheint in
der Seitenleiste und in der Home-Assistant-App). Einsteigeranleitung von der Hardware bis zum
Handy: [docs/ANLEITUNG-HOME-ASSISTANT.md](docs/ANLEITUNG-HOME-ASSISTANT.md).

Das Container-Image baut GitHub Actions bei jedem Push auf `main` (`ghcr.io/themaxxhub/essensplaner`).

## Aufbau

```
server/            Express-API, SQLite (node:sqlite), Live-Events
  adapters/        Rezeptquellen (schema.org; Cookidoo/Chefkoch folgen)
  lib/             Mengen, Kategorien, Thermomix-Format
  routes/          API-Endpunkte
src/               React-Oberfläche
tests/             Vitest
docs/KONZEPT.md    Konzept
```

## Bilder

| Wochenplan | Einkauf | Thermomix-Rezept |
|---|---|---|
| ![](docs/screenshots/wochenplan.png) | ![](docs/screenshots/einkauf.png) | ![](docs/screenshots/thermomix-rezept.png) |
