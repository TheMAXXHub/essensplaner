# Essensplaner – Konzept

Stand: 28.11.2026 · Status: Entwurf, MVP in Umsetzung

Eine Webapp für die ganze Familie: Rezepte aus verschiedenen Quellen sammeln, in eigenen
Kategorien ordnen, die Woche planen und daraus eine sortierte Einkaufsliste je Laden erzeugen.
Läuft responsiv auf Handy und Rechner und später als Unterseite im Home-Assistant-Familiendashboard
auf einem Touchscreen.

Die getroffenen Entscheidungen stehen in Abschnitt 9. Was noch nicht bestätigt ist, steht nummeriert in
Abschnitt 10 und kann einfach per Nummer bestätigt oder geändert werden.

---

## 1. Ziele

1. Ein zentraler Ort für alle Rezepte der Familie, egal ob von Cookidoo, Chefkoch, einer
   beliebigen Webseite oder selbst geschrieben.
2. Jedes Familienmitglied hat eigene Favoriten und kann Gerichte liken. Gerade Kinder sollen
   einfach mitbestimmen können, was es gibt.
3. Wochenplanung in wenigen Handgriffen, per Drag and Drop oder per Tagesauswahl.
4. Einkaufsliste mit einem Klick aus dem Wochenplan, nach Kategorien und Läden sortiert, mit
   vernünftig zusammengefassten Mengen.
5. Touchfreundlich (große Schaltflächen, kein Hover nötig), damit es auch am Wand-Tablet geht.

## 2. Funktionsumfang

Legende: **MVP** = erste Etappe (dieser Pull Request), **E2/E3/E4** = spätere Etappen (siehe Abschnitt 7).

### 2.1 Familie und Profile

| Funktion | Etappe |
|---|---|
| Profile je Familienmitglied mit Name, Farbe, Emoji-Avatar | MVP |
| Rollen: *Eltern* (alles verwalten) und *Kind* (ansehen, liken, wünschen) | MVP |
| Profilauswahl beim Start wie bei einem Streamingdienst, optional mit PIN | MVP |
| Likes („Daumen hoch“) je Person auf Rezepten, mit Avataren sichtbar | MVP |
| Wunschliste: Kinder wünschen sich Gerichte für die nächste Woche | E2 |
| Allergien, Unverträglichkeiten und Abneigungen je Person mit Warnhinweis im Plan | E2 |
| Daumen hoch / runter auf geplante Mahlzeiten | E2 |

### 2.2 Rezepte

| Funktion | Etappe |
|---|---|
| Eigene Rezepte anlegen, ändern, löschen | MVP |
| Rezepttyp: *Normal*, *Thermomix*, *Airfryer* | MVP |
| Thermomix-Schritte mit Zeit, Temperatur, Stufe, Linkslauf und Modus (z. B. Teig, Turbo, Varoma) | MVP |
| Airfryer-Schritte mit Temperatur, Zeit und „wenden/schütteln“ | MVP |
| Thermomix-Ansicht im Cookidoo-Stil („3 Min. / 100 °C / Stufe 1 / Linkslauf“) und Export als Text zum Übernehmen in „Erstellte Rezepte“ bei Cookidoo | MVP |
| Kategorien frei anlegen, umbenennen, löschen, sortieren; ein Rezept kann in mehreren Kategorien sein | MVP |
| Import per Link von jeder Seite mit strukturierten Rezeptdaten (schema.org/Recipe, u. a. Chefkoch, viele Blogs) | MVP |
| Portionen umrechnen, Mengen passen sich an | MVP |
| Suche und Filter nach Kategorie, Typ, Likes | MVP |
| Notizen, Bewertung, „zuletzt gekocht“ | E2 |
| Fotos hochladen (aktuell: Bild-URL) | E2 |
| Tags (vegetarisch, schnell, günstig …) | E2 |
| Kochmodus: Vollbild, große Schrift, ein Schritt pro Seite, Timer | E2 |
| Favoriten-Sync von Cookidoo und Chefkoch über austauschbare Adapter | E3 |

### 2.3 Wochenplaner

| Funktion | Etappe |
|---|---|
| Wochenansicht mit Mahlzeiten Frühstück, Mittag, Abend je Tag | MVP |
| Rezepte per Drag and Drop (auch per Touch) auf Tag und Mahlzeit ziehen | MVP |
| Alternativ: Rezept antippen → Tag und Mahlzeit auswählen | MVP |
| Freitext-Einträge („Essen bei Oma“, „Reste“) | MVP |
| Portionen je Eintrag | MVP |
| Woche vor/zurück blättern | MVP |
| Vorwoche kopieren | MVP |
| Vorlagen („Standardwoche“) | E2 |
| Resteverwertung: Gericht für zwei Tage, doppelte Menge einkaufen | E2 |
| Vorschläge aus Favoriten und lange nicht Gekochtem | E2 |

### 2.4 Einkaufsliste

| Funktion | Etappe |
|---|---|
| Mehrere Listen, z. B. „Aldi“, „Edeka“, „Drogerie“ | MVP |
| Eigene Kategorien anlegen, umbenennen, löschen, sortieren | MVP |
| Artikel hinzufügen, ändern, löschen, sortieren, zwischen Kategorien und Listen verschieben | MVP |
| Mengen aus Rezepten übernehmen oder eigene Menge setzen, ändern, löschen | MVP |
| Liste aus dem Wochenplan erzeugen: Vorschau, in der man Vorhandenes einfach abwählt | MVP |
| Gleiche Zutaten zusammenfassen (g/kg, ml/l werden umgerechnet) | MVP |
| Automatische Kategorie-Zuordnung über Stichwörter; die App merkt sich, wenn man einen Artikel verschiebt | MVP |
| Abhaken, für alle Geräte sofort sichtbar (Echtzeit) | MVP |
| Erledigte Artikel gesammelt entfernen | MVP |
| Vorratsliste: Dinge, die immer da sind (Salz, Öl), landen gar nicht erst auf der Liste | E2 |
| Kategorie-Reihenfolge je Laden (Gang-Reihenfolge) | E2 |
| Spracheingabe | E3 |
| Übergabe an die Home-Assistant-Einkaufsliste / To-do-Liste | E4 |

### 2.5 Technik und Bedienung

| Funktion | Etappe |
|---|---|
| Responsiv: Handy (Leiste unten), Rechner/Tablet (Leiste links) | MVP |
| Touchfreundlich: Schaltflächen ≥ 44 px, Drag and Drop per Touch | MVP |
| Echtzeit-Aktualisierung zwischen Geräten (Server-Sent Events) | MVP |
| Installierbar als App auf dem Startbildschirm (Web-App-Manifest) | MVP |
| Offline lesen (Service Worker, Einkaufsliste im Laden ohne Netz) | E2 |
| Kiosk-/Dashboard-Modus ohne Navigation für Home Assistant | E4 |
| Home-Assistant-Add-on mit Ingress | E4 |
| Datensicherung (Export/Import als JSON) | E2 |

## 3. Plattform-Anbindungen: was realistisch geht

| Quelle | Offizielle Schnittstelle? | Plan |
|---|---|---|
| **Beliebige Rezeptseite** (inkl. Chefkoch) | – | **Import per Link** über schema.org/Recipe (JSON-LD). Robust, legal unproblematisch für den Eigengebrauch, funktioniert bei den meisten großen Seiten. **Im MVP enthalten.** |
| **Chefkoch.de** Favoriten/Kochbuch | Nein | Optionaler Adapter, der mit dem eigenen Login die Kochbuch-Seiten liest. Kann jederzeit brechen. E3. |
| **Cookidoo** (Thermomix) Favoriten / „Meine Rezepte“ | Nein | Optionaler Adapter auf Basis der inoffiziellen Schnittstelle, die auch die Home-Assistant-Cookidoo-Integration nutzt. Lesen von Rezepten/Sammlungen und Einkaufsliste. Kann jederzeit brechen. E3. |
| **Export zum Thermomix** | Nein | Die App baut das Rezept im Cookidoo-Format (Zutaten, Schritte mit Zeit/Temperatur/Stufe) auf. Übernahme in Cookidoo „Erstellte Rezepte“ per Kopieren ist ein Handgriff. Ein automatischer Upload wird geprüft, sobald der Cookidoo-Adapter steht. |

Architektur dafür: Jede Quelle ist ein **Adapter** mit einheitlicher Schnittstelle
(`canHandle(url)`, `importFromUrl(url)`, optional `listFavorites(account)`). Fällt ein
inoffizieller Adapter aus, funktioniert der Rest der App weiter, und der Link-Import bleibt
als Rückfallweg.

**Zugangsdaten** für Cookidoo/Chefkoch werden nie im Repository gespeichert, sondern nur
verschlüsselt in der lokalen Datenbank oder als Umgebungsvariable auf dem eigenen Server.

## 4. Architektur

```
 Handy / Rechner / HA-Touchscreen  (Browser, PWA)
        │  HTTP (JSON-API)  +  Server-Sent Events (Live-Updates)
        ▼
 ┌──────────────────────────────────────────────┐
 │ Node.js-Server (Express)                     │
 │  ├─ REST-API  /api/...                       │
 │  ├─ Live-Events /api/events                  │
 │  ├─ Import-Adapter (schema.org, später       │
 │  │   Cookidoo, Chefkoch)                     │
 │  └─ liefert die gebaute Web-Oberfläche aus   │
 └───────────────┬──────────────────────────────┘
                 ▼
        SQLite-Datei  (data/essensplaner.db)
```

- **Ein Prozess, eine Datei**: einfach zu sichern, läuft auf einem Raspberry Pi, im Docker-Container
  oder später als Home-Assistant-Add-on.
- **Live-Updates**: Ändert jemand etwas (z. B. hakt im Laden ab), schickt der Server ein Ereignis,
  und alle offenen Geräte laden die betroffenen Daten neu.
- **Home Assistant**: Einbindung zuerst per Webseiten-Karte (iframe) im Dashboard, später als
  Add-on mit Ingress, damit Anmeldung und Zugriff über Home Assistant laufen.

### Tech-Stack

| Bereich | Wahl | Warum |
|---|---|---|
| Oberfläche | React 18 + TypeScript + Vite | verbreitet, schnell, gute Touch-Bibliotheken |
| Drag and Drop | dnd-kit | funktioniert mit Maus und Touch |
| Server | Node.js 22 + Express | schlank, gleiche Sprache wie die Oberfläche |
| Datenbank | SQLite über `node:sqlite` | keine Extra-Software, eine Datei, keine nativen Abhängigkeiten |
| Tests | Vitest | für Mengen-Logik, Import, Thermomix-Format |
| Betrieb | Docker (ein Container) | läuft überall, Grundlage für das HA-Add-on |

## 5. Datenmodell

```
users                 id, name, role(parent|child), color, avatar, pin_hash, sort
recipe_categories     id, name, sort
recipes               id, title, description, type(normal|thermomix|airfryer), servings,
                      prep_minutes, total_minutes, image_url, source_url, source_name,
                      created_by → users, created_at, updated_at
recipe_category_links recipe_id → recipes, category_id → recipe_categories
recipe_ingredients    id, recipe_id, sort, amount, unit, name, note
recipe_steps          id, recipe_id, sort, text,
                      tm_time_sec, tm_temp, tm_speed, tm_reverse, tm_mode,   (Thermomix)
                      af_temp, af_time_min, af_shake                           (Airfryer)
recipe_likes          user_id → users, recipe_id → recipes, created_at
meal_plan             id, date(YYYY-MM-DD), meal(breakfast|lunch|dinner), recipe_id?,
                      title?, servings, sort
shopping_lists        id, name, sort
shopping_categories   id, name, sort
shopping_items        id, list_id, category_id?, name, amount?, unit?, checked, sort,
                      from_plan(0|1), created_at
ingredient_categories name_key → shopping_categories   (gelernte Zuordnung)
```

Mengen werden als Zahl plus Einheit gespeichert, damit Umrechnen und Zusammenfassen
möglich sind. Freitext wie „1 Prise“ oder „etwas“ bleibt als Einheit ohne Zahl erhalten.

## 6. Bedienkonzept

- **Navigation**: Rezepte · Wochenplan · Einkauf · Einstellungen. Unten auf dem Handy, links ab
  Tablet-Breite.
- **Profilwechsel** über den Avatar oben rechts. Kinderprofile sehen keine Lösch- und
  Bearbeiten-Knöpfe.
- **Wochenplan**: Auf breiten Bildschirmen Rezeptleiste links, Woche rechts, Ziehen per
  Drag and Drop. Auf dem Handy Rezept antippen → „Einplanen“ → Tag und Mahlzeit wählen.
- **Einkaufsliste erzeugen**: „Aus Wochenplan“ → Zeitraum → Vorschau aller Zutaten, zusammengefasst
  und vorsortiert, alles angehakt → Vorhandenes abwählen → Zielliste wählen → übernehmen.

## 7. Etappen

| Etappe | Inhalt | Ergebnis |
|---|---|---|
| **MVP (E1)** | Profile + Likes, Rezepte inkl. Thermomix/Airfryer-Schritte, Kategorien, Link-Import, Portionen, Wochenplan mit Drag and Drop, Einkaufslisten mit Kategorien, Mengen-Zusammenfassung, Live-Sync, Docker | Im Alltag nutzbar |
| **E2** | Wunschliste der Kinder, Allergien, Kochmodus mit Timern, Notizen/Bewertung/zuletzt gekocht, Foto-Upload, Tags, Vorratsliste, Gang-Reihenfolge je Laden, Vorlagen, Offline, Datensicherung | Komfort |
| **E3** | Cookidoo- und Chefkoch-Adapter (Favoriten lesen), Spracheingabe, Vorschläge | Plattformen verknüpft |
| **E4** | Übergabe an HA-Einkaufsliste, ggf. Cookidoo-Einkaufsliste, Kiosk-Modus ausbauen | Familiendashboard |

> Update 28.11.: Das Home-Assistant-Add-on mit Ingress ist in den MVP vorgezogen.

## 8. Sicherheit und Datenschutz

- Betrieb im eigenen Heimnetz als Home-Assistant-Add-on. Von unterwegs geht der Zugriff über
  Nabu Casa und den Home-Assistant-Login; die App wird nicht offen ins Internet gestellt.
- Optionaler Haushalts-Zugangscode (`APP_ACCESS_CODE`) schützt die ganze App.
- Profil-PINs werden nur als Hash gespeichert.
- Keine Zugangsdaten im Repository; `.env` ist von Git ausgeschlossen.

## 9. Entscheidungen (Stand 28.11.2026)

| Frage | Antwort | Folge |
|---|---|---|
| Betrieb | Home-Assistant-Add-on (HA wird neu aufgesetzt) | Add-on mit Ingress vorgezogen, Anleitung in [ANLEITUNG-HOME-ASSISTANT.md](ANLEITUNG-HOME-ASSISTANT.md); läuft bis dahin auch eigenständig |
| Zugriff unterwegs | ja | Nabu Casa + Home-Assistant-App; Anmeldung über Home Assistant |
| Familie | 2 Erwachsene, 2 Kinder (eins liest gut, eins fängt gerade an) | Kinderansicht mit großen Bildern, Emojis und großen 👍-Knöpfen; Einstellungen für Kinder ausgeblendet |
| Anmeldung | Profilauswahl mit optionaler PIN | wie umgesetzt |
| Thermomix | **TM7** | Modi und Temperaturen bis 160 °C (Anbraten) für TM7 |
| Favoriten-Abgleich | wichtig | Cookidoo-Adapter in Etappe 3 hat Priorität |
| Rezeptportale | Cookidoo, Chefkoch, Zaubertopf, Familienkost | Link-Import erkennt Thermomix-Einstellungen im Text („10 Sek./Stufe 5“) und markiert solche Rezepte automatisch als Thermomix |
| Läden | Aldi, Edeka, Netto, Rewe, Lidl, dm; mehrere örtliche Bäcker | als Listen vorangelegt (Bäcker als eine Liste, bei Bedarf aufteilen) |

### Noch offen

1. Darf das GitHub-Repository **öffentlich** werden? Home Assistant lädt Add-ons nur aus öffentlichen
   Repositories (Alternative: separates öffentliches Add-on-Repository).
2. ~~Hardware~~ → entschieden: vorhandener **Mac mini 2018** mit Home Assistant OS in VirtualBox; späterer Umzug auf Green/Mini-PC per Backup möglich.

## 10. Noch zu bestätigen

Bis zur Antwort gilt jeweils der Vorschlag.

1. **Mahlzeiten im Wochenplan:** Frühstück, Mittag, Abend. *(Snacks oder Pausenbrot dazu?)*
2. **Was Kinder dürfen:** Rezepte ansehen, liken und Gerichte einplanen; Rezepte ändern oder
   löschen nur Eltern. *(Alternative: Kinder dürfen nur liken und wünschen, einplanen nur Eltern.)*
3. **Rezeptkategorien zum Start:** Frühstück, Vorspeisen, Hauptgerichte, Abendessen, Kinder,
   Desserts, Geburtstag. *(Jederzeit in den Einstellungen änderbar.)*
4. **Bäcker:** eine gemeinsame Liste „Bäcker“ statt einer eigenen Liste je Bäcker.
5. **Einkaufskategorien zum Start:** Obst & Gemüse, Brot & Backwaren, Milch & Käse, Fleisch & Fisch,
   Nudeln/Reis/Getreide, Backen, Gewürze & Öle, Konserven & Gläser, Tiefkühl, Getränke,
   Süßes & Snacks, Drogerie & Haushalt, Sonstiges.
6. **Woche und Einkaufsliste:** Die Woche beginnt am Montag; „Einkaufsliste erstellen“ nimmt
   standardmäßig Montag bis Sonntag der angezeigten Woche.
7. **Portionen:** Neue Rezepte starten mit 4 Portionen.

