# Padel Doppel- und Einzelcourts

Turnier-Tool für Padel im Sportunterricht mit Doppel- **und** Einzelcourts: eine einzige `index.html`, ohne Build und ohne Abhängigkeiten. Modus wie [Padel-analog-Schoch](https://github.com/schorschi72/Padel-analog-Schoch), ergänzt um Einzelcourts: Die Einzel werden gleichmässig auf alle verteilt, und es spielen jeweils zwei in der Rangliste benachbarte Personen gegeneinander.

- **Online:** https://schorschi72.github.io/Padel-Doppel-und-Einzelcourts/ (Stand wird im Browser gespeichert)
- **Mehrere Geräte im WLAN:** `node server.js` (oder `start.bat`), dann `http://<IP>:8081` öffnen. Nur so erscheint die Karte «Mehrere Geräte» mit Turnier-Code.
- **Tests:** `node test-logic.js`
