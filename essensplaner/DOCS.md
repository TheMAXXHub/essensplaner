# Essensplaner

## Installation

1. In Home Assistant **Einstellungen → Add-ons → Add-on Store** öffnen.
2. Oben rechts **⋮ → Repositories** wählen und `https://github.com/TheMAXXHub/essensplaner` hinzufügen.
3. **Essensplaner** auswählen, **Installieren**, dann **Starten**.
4. **In Seitenleiste anzeigen** einschalten.

Der Essensplaner erscheint jetzt in der Seitenleiste – am Rechner, auf dem Wand-Tablet und in der
Home-Assistant-App auf dem Handy, also auch unterwegs.

## Dashboard-Karte

Für das Familiendashboard eine Karte vom Typ **Webseite** anlegen und als Adresse die Seite des
Add-ons mit `?kiosk=1` verwenden.

## Optionen

- `access_code`: nur nötig, wenn der direkte Port 3000 freigegeben wird. Über die Seitenleiste
  schützt bereits der Home-Assistant-Login.

## Daten

Alle Daten liegen in der Add-on-Datenablage und werden mit den normalen Home-Assistant-Backups
gesichert.
