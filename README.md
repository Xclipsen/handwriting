# Handwriting (Xclipsen)

Persönlicher Fork von [Handwriting von Alan](https://github.com/ellimist-afk/handwriting), mit Erweiterungen für Mitschriften am iPad. Diese erste Testversion ist ein Schritt zu einem Goodnotes-ähnlichen Arbeitsablauf. Sie bietet noch keine vollständige Goodnotes-Funktionsgleichheit und wurde noch nicht auf einem echten iPad getestet.

## Über BRAT installieren

Obsidian mindestens **1.12.3**, BRAT mindestens **1.1.0**. In BRAT **Add beta plugin** öffnen und **`Xclipsen/handwriting`** eintragen. Version **`1.4.22-xclipsen.1`** wählen (oder Latest). Die Release-Dateien werden direkt von GitHub geladen.

Der Fork behält die Plugin-ID `handwriting` und das bestehende Tintenformat. **Handwriting vorher deaktivieren**, dann den Fork über BRAT installieren und **Handwriting (Xclipsen)** aktivieren. Bestehende Einstellungen und Handschrift werden weiterverwendet. Nicht als zweite, gleichzeitig laufende Kopie installieren. Community-Updates des Originals würden den Fork wieder ersetzen; Updates für diese Version über BRAT beziehen. Falls das Original bereits über BRAT verwaltet wird, dessen Repository aus der BRAT-Liste entfernen und diesen Fork hinzufügen.

## So arbeitest du damit

- **Linien und Tastatur:** In den Plugin-Einstellungen unter Appearance „Paper background“ auf Lines oder Grid stellen und „Align typed text to paper“ einschalten. „Typed text baseline adjustment“ korrigiert bei Bedarf den Abstand für deine Schriftart. Die Ausrichtung ist standardmäßig aus, weil eine Änderung der Textabstände bereits vorhandene Handschrift nicht mitverschiebt. Neue gemischte Notizen am besten von Beginn an mit eingeschalteter Ausrichtung anlegen.
- **Stift bleibt Stift:** „Tastatur im Stiftmodus sperren“ ist auf Mobilgeräten standardmäßig an. Im Notiztext öffnen weder Stift- noch Fingertipps die Tastatur. Der Tastaturknopf in der Zeichenleiste (oder der Befehl „Pen on / off“) wechselt bewusst zum Tippen. Beim Rückwechsel wird die Tastatur geschlossen. Suche, Titel und andere Obsidian-Eingabefelder behalten ihre normale Tastatur. Falls die Leiste verborgen ist, „Toolbar visibility“ auf On stellen.
- **Unter Handschrift weitertippen:** Beim Tastaturknopf setzt der Cursor unter die belegte Fläche. Leere vorhandene Zeilen werden genutzt; falls nötig, werden neue Leerzeilen am Ende ergänzt. Bestehender Text bleibt erhalten und zusätzliche Zeilen lassen sich rückgängig machen. Ein Cursor, der bereits unter dem Inhalt steht, bleibt dort. Die Funktion lässt sich mit „Unter Handschrift und Bildern weiterschreiben“ abschalten.
- **Bilder und Arbeitsblätter:** Ein Bild in einer normalen Markdown-Notiz einbetten (`![[Bild.png]]`) und darauf schreiben. Beim Tastaturwechsel geht es darunter weiter. Über das Dateimenü „Notizen daneben öffnen“ wird für ein Bild ein wiederverwendbares Markdown-Arbeitsblatt mit eingebettetem Original angelegt. Daneben öffnet sich eine Notiz mit „Notizen“ und einer Aufgabenliste.
- **PDFs:** Derselbe Dateimenüpunkt öffnet das PDF in der bestehenden PDF-Zeichenansicht und die Begleitnotiz daneben. Alternativ den Befehl „Notizen neben Bild oder PDF öffnen“ verwenden; er bietet eine Dateiauswahl an. Erzeugte Notizen landen im in Obsidian eingestellten Ordner für neue Notizen, z. B. `new notes`.

## Freie Arbeitsfläche: direkt schreiben und Material verschieben

Im Dateimenü eines Bildes/PDFs **„Auf freier Arbeitsfläche öffnen“** auswählen. Alternativ den Befehl **„Freie Arbeitsfläche für Bild oder PDF öffnen“** verwenden. Die neue Arbeitsfläche landet ebenfalls im Ordner für neue Notizen und wird beim nächsten Öffnen wiederverwendet.

- **Stift / Marker:** direkt auf Bildern, PDF-Seiten und daneben schreiben. Finger schieben die Ansicht; zwei Finger zoomen. Während eines Stiftstrichs verschieben Handballenkontakte die Fläche nicht.
- **Verschieben:** Karten am oberen Griff bewegen; der Griff rechts unten ändert die Größe. Bild- und PDF-Proportionen bleiben erhalten. Stiftstriche, die auf einer Karte beginnen, sind an sie gebunden und bewegen bzw. skalieren sich mit ihr.
- **Tastatur:** bewusst zum Tippen wechseln. Nur in diesem Modus sind Textfelder aktiv. **Text +** legt ein neues Feld unter den Inhalten derselben Spalte an. Textfelder speichern Text bzw. Markdown. Überschriften und Aufgabenlisten werden angezeigt, ohne Leerzeilen zusammenzufassen. Aufgaben lassen sich in der Vorschau im Verschiebemodus abhaken.
- **Material +:** weitere Bilder/PDFs aus dem Vault hinzufügen. **PDF-Seite +** legt eine ausgewählte Seite als weitere Karte ab. Jede Seite wird einzeln gerendert; Original-PDFs bleiben unverändert.
- **Karte entfernen**, **Rückgängig**, **Wiederholen:** Karten und Striche auf der Arbeitsfläche bearbeiten. Entfernen einer Karte löscht keine Originaldatei.

Die Arbeitsfläche ist eine eigene **`.hwb`-Datei**, kein Obsidian Canvas. Sie speichert Karten, Text und Stiftstriche gemeinsam als JSON und wird über Obsidian automatisch gespeichert. Bilder und PDFs werden darin nur referenziert. Die bisherigen Markdown- und PDF-Anmerkungen des ursprünglichen Plugins bleiben in dessen bestehendem Tintenformat. Stiftstriche auf einer Arbeitsfläche sind nicht automatisch Anmerkungen im Original-PDF.

## Grenzen dieser Testversion

Normale Textzeilen folgen den Regeln; Überschriften, Tabellen, Codeblöcke und eingebettete Inhalte können eigene Abstände haben. Handschrift liegt weiterhin über Markdown und wird bei späterem Umformatieren des Textes nicht automatisch mit verschoben. Für normale Markdown-Notizen ist „Notizen daneben“ eine geteilte Obsidian-Ansicht; die freie Arbeitsfläche bietet zusätzlich verschiebbare Textfelder. OCR, ein Export der gesamten Arbeitsfläche als PDF und durchgehende paginierte Notizbücher sind noch nicht enthalten. Materialreferenzen in `.hwb` werden bei externen Dateiumbenennungen derzeit nicht automatisch angepasst. Im Lesemodus werden ergänzte Leerzeilen durch Markdown zusammengefasst; zum gemischten Arbeiten die Bearbeitungsansicht/Live Preview verwenden.

## Entwicklung und Prüfung des Forks

`npm ci`, `npm test`, `npm run build`. Für die manuelle Browserprüfung mit echtem CodeMirror: `node scripts/study-preview.mjs`, dann Port 4318 öffnen (`/` für Markdown, `/board` für die freie Fläche). Der Browseraufbau simuliert die mobile Plattform; er ersetzt keine Prüfung der Apple-Pencil-Eingabe oder iPad-Bildschirmtastatur. Einige bestehende Tests und die ursprünglichen Render-Tests benötigen separat installierte Playwright-Browser.

Die ursprüngliche Lizenz, Autorenangaben und Markenhinweise bleiben erhalten. Dies ist ein eigenständig betreuter Fork und keine vom ursprünglichen Autor betreute Veröffentlichung. Für diesen Fork wurde die Erlaubnis des Autors vom Auftraggeber bestätigt; daraus folgt keine allgemeine Erlaubnis zur Weitergabe weiterer veränderter Versionen.

---

## Ursprüngliche Dokumentation

Handwrite, highlight, erase and lasso directly on your notes and PDFs. Your notes stay Markdown.

Open a note and write. The note stays a `.md` file.

## removing the plugin

your ink is not stored "in" the markdown. it lives in a folder at your vault root, separate from the editor's text.

disable the plugin and your notes STAY EXACTLY THE SAME - the ink just stops rendering. re-enable and it comes back.

one line is written to the invisible frontmatter of a note when you first write on it - `handwriting-page-id`.

a note you never inked on is never modified.

## what it does

Here's a demonstration of some of the features: https://youtu.be/TUeniA9BZcc

### right now you can

* handwrite, highlight, color palette, size sliders
* erase, two modes, size slider
* lasso, compatible with side button; move the selection, delete it, copy/paste it across notes (resize and rotate coming soon)
* insert space tool
* undo/redo ink + text
* draw + pan with the mouse if you want
* pdfs: annotate, export, snip

### features

* data yours forever
   * your ink is all stored here: your vault's `.handwriting/` folder
   * [what that folder looks like](https://imgur.com/a/60GBWnn)
* pressure sensitivity
* palm rejection
* pen toolbar with auto-hide
* pinch to zoom (pdfs always; notes with **Infinite canvas** on)
* ink prediction + smoothing
* lined, grid, and dotted paper background
* export ink as svg or pdf
* true infinite canvas
* ink works in embeds
* handwriting to shape snap

### works on

windows · macos · linux · ipad · boox · android

### doesn't really work on

iphone

---

### ipad notes

> turn off Scribble or ios will draw its own black ink over your strokes, and its scratch-out gesture may delete ink.
>
> **iPad Settings → Apple Pencil → Scribble → Off**

---

## installing

### method 1 - the community plugin directory

it's in the community plugin directory:

1) Settings
2) Community plugins
3) Browse
4) search Handwriting
5) Install and enable

### method 2 - direct link

can also just get it here:

https://community.obsidian.md/plugins/handwriting

### method 3 - BRAT, for beta builds

if you want beta builds before they're released, use BRAT:

open your Obsidian vault > Settings > community plugins in left side bar

turn ON community plugins > browse

search for BRAT > hit install and enable > click Settings >

Scroll down till you see this and hit the plus in upper right hand

<img width="464" height="167" alt="the BRAT settings panel, with the add-plugin button in the upper right" src="https://github.com/user-attachments/assets/049f790d-7e7f-452b-94ae-36d50f06b6ae" />

paste this in : ellimist-afk/handwriting > hit add plugin

### required

Obsidian 1.12.3 or newer. please send reports.

## using it

### the toolbar

tap a tool in the toolbar to use it: pen, highlighter, eraser, lasso, insert space or pan. pan lets you drag the page with the pen tip. on a narrow pane, some buttons may move behind **More**.

tap the pen, highlighter or eraser again while it is selected to open its controls. press `Esc` or tap outside the popover to close it.

the keyboard button disables pen input so a tap can place the caret and open the on-screen keyboard. `Pen on / off` does the same from the command palette.

this also applies to pdfs. with the pen disabled, taps pass through to the pdf viewer.

### mouse input

to use the toolbar with a mouse, run `Handwriting: Mouse on / off`.

click a tool to use it with the mouse. click the active tool again to return to the normal cursor.

### eraser modes

the eraser has two modes:

- **stroke** erases the entire stroke
- **reticle** erases only the part beneath the reticle

tap the eraser button to select a mode. stroke is the default.

the eraser button also toggles the eraser on and off. with **Extra commands for hotkeys** enabled, `Toggle eraser on / off` and `Eraser size: next` are available in the command palette.

### colors and favorites

tap the pen button to open its size slider, favorites and 8 pen colors. tap the highlighter button to open its size slider, also with favorites and 5 highlighter colors.

selecting a color applies it to the corresponding nib.

### extra commands for hotkeys

enable **Extra commands for hotkeys** in settings to add these commands to the command palette:

- `Ink color: next`
- `Pen color: next`
- `Highlighter color: next`
- `Ink size: next`
- toggles for eraser, lasso, insert space and pan
- `Pen preset 1` through `4`
- `Highlighter preset 1` through `4`
- a save command for each preset slot

each command can be assigned its own hotkey.

the commands are hidden by default because their number makes other Handwriting commands harder to find. disabling the setting removes them from the palette but preserves their hotkey assignments.

### shape snap

hold the pen still for about a third of a second at the end of a stroke to snap it into a line, triangle, rectangle, circle or ellipse.

with a mouse, pause at the end of a stroke and select **Snap**.

---

### obsidian sync notes

> `.handwriting/` is a hidden folder. many sync services do not sync hidden folders by default, including Obsidian Sync, iCloud and Dropbox.
>
> if you use one of these services, enable **Compatibility with Obsidian Sync, iCloud and Dropbox** in Handwriting settings.
>
> Obsidian Sync also needs **Sync all other types** turned on (Settings, Sync, selective sync). ink is saved as `.json` files, and Obsidian Sync skips those by default.

---

## how it works

this is a section dedicated to anyone curious about the mechanisms

to sum up: Obsidian's live editor handles the Markdown. transparent canvas layer above it draws the ink. then logic layer decides whether or not the thing poking it is a pen, a finger, or a palm

### where is ink stored

your ink is one json file per note in /.handwriting/

(your vault)/.handwriting/

sidecar is a digital photography term that refers to a small file besides a main file, that holds information about the main file. this is a useful analogy

in this case, the sidecar stores your ink as coordinates - your note is linked to your ink by a single properties line in the properties field of your note. this link + the coordinates tells Obsidian where all the ink is

what this means practically is that no matter what happens to the ink, the text in your note will be safe, as the note itself is not modified (besides its frontmatter).

### why the ink looks good

a typical pen reports ~200-250 dots/events a second. what other handwriting apps probably do (almost certainly) is draw straight lines between each dot - this is what causes the jaggedness or spikiness on boox or other e-ink devices, also because the pen trembles a bit naturally

what i did is smooth the curve by adding the previous dot into the calculation. this causes bad perceived lag, so i had to replace the last stretch of the curve to the pen tip with a straight line in real time

### how does it stay still

ink coordinates are stored in the sidecar. origin is at the top-left of the text column, absolute y down the document.

any transformation of the viewport, Handwriting calculates where that part of the note is on your screen and redraws the ink. then, Handwriting matches the overlay to the live editor pane.

this sounds pretty straightforward. 

however if you resize Obsidian, resize a window pane, change the font size, pinch the screen, zoom with ctrl+, ctrl-, or ctrl & scroll, use a theme that moves the text column, use a theme that moves the live editor, change the readable line length setting, or simply pan, the coordinates must transform to match

### undo/redo

if you draw, type, then erase, ctrl+z should undo those things in the order you did them

this meant Obsidian, not just Handwriting, needed to know what an ink action is and in what order

each ink action had to be translated to be able to be recorded in obsidian's undo history. adding a stroke. moving a lasso selection. which strokes moved and by how much. erasing. what was removed and how much of it

teaching these operations to participate in the editor's history alongside text gives seamless undo/redo for text and ink

if you have any questions i will try to answer as best i can

## reporting problems

[open an issue](https://github.com/ellimist-afk/handwriting/issues/new/choose). report what happened. remember to include which device and pen please.

EZMODE reporting:

run `Bug report: record`.

reproduce the bug.

run `Bug report: send`.

press `Upload` and the report comes straight to me 🙂 paste the id it gives you into your issue or the reddit thread so I know where it came from.

for those of you nervous about sending bug reports: the report holds your pen strokes (coordinates and timings), the device and window size, the ink settings that were active, and, if you undid or redid while recording, the undo or redo key, the cursor offset and the scroll position. it never holds your note's text. 

and i guarantee nothing will leave your device unless you press `Upload` button. still uncomfortable with telemetry? `Copy` and `Save to Vault` buttons are offline ways to do bug reports

## coming soon

* audio alongside ink
* ruler + compass on screen
* laser pointer
* ocr / handwriting to text ( very soon )
* searchable handwriting ( very soon )
* handwriting to math/latex ( very soon )
* text boxes ;)
* canvas mode
* more custom colors

## money

Handwriting is free. i still work on it almost every night. if you want to buy me a coffee:
https://ko-fi.com/ellimistafk

thank you for using my plugin.

## license

CC BY-NC-ND 4.0

disclaimer: ai assistance was used in this project.

## why i built this

back in uni i remember taking biochem notes on a Surface Pro 4 with stars in my eyes. drawing structures and typing labels on the same OneNote page felt like literal magic. ten years later, now for work, I'm still using onenote - and i consider it a prison. 

things change.
 
Obsidian has almost reached feature-parity for me but there's one last integration that keeps me falling back into the hands of Microsoft.

**Handwriting is OneNote's last bastion.**

not to wax poetic but i am beyond ready to break out.

Handwriting is designed for students, educators, engineers, artists, or anyone who needs to handwrite and type in Obsidian.
