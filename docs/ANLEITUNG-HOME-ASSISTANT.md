# Essensplaner mit Home Assistant – Schritt für Schritt

Diese Anleitung bringt den Essensplaner auf einen eigenen kleinen Server zu Hause. Danach könnt
ihr ihn am Handy (auch unterwegs im Supermarkt), am Rechner und auf einem Wand-Tablet nutzen.
Ihr braucht dafür keine Programmierkenntnisse.

**So sieht das Ergebnis aus**

- Auf eurem **Mac mini (2018)** läuft **Home Assistant** in einer *virtuellen Maschine*, also
  einem „Computer im Computer“. macOS bleibt ganz normal erhalten.
- In Home Assistant läuft der Essensplaner als **Add-on**, also als Erweiterung. Home Assistant
  kümmert sich um Start, Updates und Backups.
- **Nabu Casa** (Home Assistant Cloud) sorgt dafür, dass ihr auch von unterwegs sicher
  darauf zugreifen könnt, ohne Einstellungen am Router.
- Auf jedem Handy ist die **Home-Assistant-App** installiert. Darin findet ihr den Essensplaner
  in der Seitenleiste.

Zeitaufwand: etwa 1 bis 2 Stunden, verteilt auf einen Nachmittag.

---

## Schritt 1: Ist der Mac mini geeignet?

Ja. Der Mac mini 2018 hat einen Intel-Prozessor und mindestens 8 GB Arbeitsspeicher. Das reicht
für Home Assistant mit dem Essensplaner gut aus.

Warum eine virtuelle Maschine und nicht direkt installieren? Der Mac mini 2018 hat einen
Sicherheitschip (T2), mit dem andere Betriebssysteme nur mit viel Aufwand starten.
Die virtuelle Maschine umgeht das, und macOS bleibt dabei nutzbar.

Was du brauchst:
- den Mac mini, per **Netzwerkkabel** mit dem Router verbunden (stabiler als WLAN)
- etwa **40 GB freien Speicherplatz**
- Der Mac muss **dauerhaft eingeschaltet** bleiben. Er braucht im Leerlauf grob 10 bis 20 Watt,
  das sind etwa 25 bis 50 € Strom im Jahr.

## Schritt 2: Den Mac auf Dauerbetrieb einstellen

In **Systemeinstellungen** (die Namen können je nach macOS-Version leicht abweichen):

1. **Energie** (bzw. *Energie sparen*):
   - „Ruhezustand automatisch verhindern“ bzw. „Computer nie in den Ruhezustand“ **einschalten**
   - „Nach Stromausfall automatisch starten“ **einschalten**
2. **Benutzer:innen & Gruppen → Automatische Anmeldung** für deinen Benutzer aktivieren
   (nötig, damit die virtuelle Maschine nach einem Neustart von selbst startet; geht nur, wenn
   FileVault aus ist).
3. **Allgemein → Softwareupdate → Automatische Updates**: „macOS-Updates installieren“
   **ausschalten**. Updates machst du lieber selbst, damit der Mac nicht nachts neu startet.
   Sicherheitsupdates dürfen an bleiben.

## Schritt 3: Home Assistant in VirtualBox installieren

Home Assistant beschreibt diesen Weg selbst; Details mit Bildern findest du unter
<https://www.home-assistant.io/installation/macos>.

1. **VirtualBox** für *Intel-Macs* von <https://www.virtualbox.org/wiki/Downloads> laden und
   installieren. macOS fragt einmal nach einer Freigabe unter **Datenschutz & Sicherheit**,
   die musst du bestätigen.
2. Das **Home Assistant OS-Abbild für VirtualBox** (Datei endet auf `.vdi.zip`) über den Link
   auf der Seite oben herunterladen und mit Doppelklick entpacken. Die `.vdi`-Datei in einen
   dauerhaften Ordner legen, z. B. `Dokumente/HomeAssistant`.
3. In VirtualBox **Neu** klicken:
   - Name: `Home Assistant`, Typ: **Linux**, Version: **Other Linux (64-bit)**
   - Arbeitsspeicher: **4096 MB**, Prozessoren: **2**
   - **EFI aktivieren** (Häkchen bei „Enable EFI“)
   - Festplatte: **„Vorhandene virtuelle Festplatte verwenden“** und die `.vdi`-Datei wählen
4. Die neue Maschine markieren → **Ändern**:
   - **Netzwerk → Adapter 1 → Angeschlossen an: „Netzwerkbrücke“**, Name: **Ethernet**
     (dadurch bekommt Home Assistant eine eigene Adresse im Heimnetz)
   - **Audio** ausschalten
5. **Starten**. Nach etwa 5 bis 10 Minuten ist Home Assistant bereit.

**Automatisch mit dem Mac starten:** Diese Zeile startet die Maschine unsichtbar im Hintergrund:

```bash
/Applications/VirtualBox.app/Contents/MacOS/VBoxManage startvm "Home Assistant" --type headless
```

Am einfachsten geht das so: **Automator** öffnen → **Neues Dokument → Programm** → links die
Aktion **„Shell-Skript ausführen“** in das Fenster ziehen → die Zeile oben einfügen → als
`Home Assistant starten` im Ordner *Programme* sichern. Dann unter **Systemeinstellungen →
Allgemein → Anmeldeobjekte** auf **＋** klicken und dieses Programm hinzufügen.

## Schritt 4: Home Assistant einrichten

1. Am Rechner oder Handy im Browser **<http://homeassistant.local:8123>** öffnen.
   Klappt das nicht, im Router (z. B. FRITZ!Box → Heimnetz → Netzwerk) nach dem Gerät
   „homeassistant“ suchen und dessen Adresse verwenden, z. B. `http://192.168.178.50:8123`.
   Tipp: Im Router für dieses Gerät **„immer die gleiche IP-Adresse zuweisen“** einstellen.
2. **„Neues Zuhause erstellen“** wählen, dann deinen Namen, einen Benutzernamen und ein sicheres
   Passwort eingeben. Das ist dein Administrator-Konto.
3. Standort, Zeitzone und Einheiten bestätigen. Gefundene Geräte kannst du erst mal überspringen.

**Konten für die Familie (empfohlen):** Unter **Einstellungen → Personen → Person hinzufügen**
für jedes Familienmitglied eine eigene Person anlegen und „Anmelden erlauben“
einschalten. Die Kinder bekommen **kein** Administratorrecht.

## Schritt 5: Essensplaner als Add-on installieren

1. **Einstellungen → Add-ons → Add-on Store** öffnen (unten rechts).
2. Oben rechts auf **⋮ → Repositories** tippen.
3. Diese Adresse eintragen und **Hinzufügen** klicken:
   `https://github.com/TheMAXXHub/essensplaner`
4. Das Fenster schließen. Unten in der Liste erscheint **„Essensplaner Add-ons“** mit dem
   **Essensplaner**. Antippen.
5. **Installieren** klicken und warten, bis die Installation fertig ist (beim ersten Mal ein paar
   Minuten).
6. **Starten** klicken und **„In Seitenleiste anzeigen“** einschalten.
7. In der linken Seitenleiste erscheint **🍴 Essensplaner**. Beim ersten Öffnen legst du dein
   Profil an, danach in den Einstellungen die Profile für die Familie.

> Hinweis: Damit Home Assistant das Add-on findet, muss das GitHub-Repository **öffentlich** sein
> (es enthält keine Passwörter oder persönlichen Daten), oder wir legen ein separates öffentliches
> Add-on-Repository an.

## Schritt 6: Zugriff von unterwegs mit Nabu Casa

1. In Home Assistant **Einstellungen → Home Assistant Cloud** öffnen.
2. **Kostenlos testen** wählen und ein Konto anlegen. Die Testphase dauert in der Regel einen Monat,
   danach kostet es um die 7,50 € im Monat (aktueller Preis auf <https://www.nabucasa.com>).
   Mit dem Geld wird auch die Entwicklung von Home Assistant finanziert.
3. Nach der Anmeldung **Fernsteuerung** einschalten. Home Assistant zeigt eine Adresse wie
   `https://abcdef123.ui.nabu.casa`. Mehr musst du nicht tun, auch nicht am Router.

## Schritt 7: App aufs Handy

1. Auf jedem Handy die App **Home Assistant** installieren
   ([iPhone](https://apps.apple.com/app/home-assistant/id1099568401) ·
   [Android](https://play.google.com/store/apps/details?id=io.homeassistant.companion.android)).
2. App öffnen. Im WLAN zu Hause findet sie euren Server von selbst. Mit dem eigenen
   Benutzernamen anmelden.
3. Ist Nabu Casa eingerichtet, verbindet sich die App unterwegs automatisch über die Cloud.
4. Den **Essensplaner** in der Seitenleiste öffnen. Tipp: In der App unter
   **Einstellungen → Companion App → Seitenleiste** den Essensplaner nach oben ziehen.

Für die Kinder: Am besten ein Tablet oder ein altes Handy mit der App und der
Anmeldung des Kindes. Im Essensplaner dann das eigene Profil wählen. Kinderprofile sehen große Bilder
und große 👍-Knöpfe und können nichts löschen.

## Schritt 8 (optional): Wand-Tablet im Familiendashboard

1. In Home Assistant ein Dashboard öffnen → **⋮ → Dashboard bearbeiten → Karte hinzufügen →
   Webseite**.
2. Als Adresse die Seite des Essensplaners aus der Seitenleiste verwenden und `?kiosk=1`
   anhängen.
3. Speichern. Mit `?kiosk=1` sind die Bedienelemente größer, Logo und Profilwechsel sind
   ausgeblendet.

## Daten und Backups

Alle Rezepte, Pläne und Listen liegen im Add-on und sind in den **automatischen Backups von Home
Assistant** enthalten (**Einstellungen → System → Backups**). Tipp: Backups zusätzlich in
Nabu Casa oder auf einem USB-Stick speichern lassen.

---

## Später: Umzug auf eigene Hardware

Wenn der Mac mini anderweitig gebraucht wird oder Home Assistant mehr steuern soll (z. B.
Zigbee-Geräte per USB-Stick, die in der virtuellen Maschine umständlicher sind), lohnt sich eine
eigene kleine Box:

| Gerät | Preis (ca.) | Strom |
|---|---|---|
| **Home Assistant Green** | 100–130 € | 3–5 W |
| Mini-PC mit Intel N100 und 16 GB | 150–200 € | 6–10 W |

Der Umzug ist einfach: In Home Assistant ein **Backup** erstellen und herunterladen, auf dem
neuen Gerät beim ersten Start **„Aus Backup wiederherstellen“** wählen. Der Essensplaner mit
allen Rezepten zieht automatisch mit.

## Bis Home Assistant läuft

Der Essensplaner läuft auch ohne Home Assistant, zum Ausprobieren zum Beispiel auf deinem
Rechner. Dafür brauchst du **Node.js 22** von <https://nodejs.org> und dann im Projektordner:

```bash
npm install
npm run build
npm start
```

Danach ist die App unter <http://localhost:3000> erreichbar und im gleichen WLAN auf dem Handy
unter `http://<IP-deines-Rechners>:3000`. Die Daten liegen im Ordner `data/` und lassen sich
später ins Add-on übernehmen.

## Was ist „Docker“?

Docker verpackt eine App mit allem, was sie braucht, in einen **Container**, also eine fertige
Kiste, die auf jedem Server gleich läuft. Home Assistant nutzt das intern für alle Add-ons. Du
musst damit also nichts selbst machen. Die `Dockerfile` im Projekt ist nur die Bauanleitung für
diese Kiste.
