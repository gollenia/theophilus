# Changelog

Dieses Changelog fasst die Änderungen anhand der Git-Tags und der jeweiligen Commits zusammen.

## [v1.9.11](https://github.com/gollenia/theophilus/tree/v1.9.11) – 2026-12-31

### Verbesserungen

- Beim Wechsel zwischen Seiten gibt Theophilus nicht mehr benötigte Echtzeitkanäle frei. Beim Abgleich lädt die App den Dokumentinhalt nur dann erneut, wenn eine neuere Version vorliegt.
- Diagramme derselben Sammlung teilen sich ihre Daten. Hintergrundanfragen haben ein Zeitlimit und werden bei einem Seitenwechsel abgebrochen, wenn sie nicht mehr benötigt werden.
- Nach der Rückkehr zur App aktualisieren sich die Kalender zeitversetzt. Es laufen höchstens drei Kalenderabrufe gleichzeitig. Fällt ein Kalender aus, zeigt die Seitenleiste weiterhin die Termine der übrigen Kalender an.
- Die PWA sucht zuerst im Cache der aktuellen Version. Ältere Dateien bleiben verfügbar, solange offene Fenster sie noch benötigen könnten.
- Dokumentbilder und hochgeladene Icons laden erst in der Nähe des sichtbaren Bereichs. Die Druckansicht lädt weiterhin alle Originalbilder.

## [v1.9.10](https://github.com/gollenia/theophilus/tree/v1.9.10) – 2026-12-31

### Neu

- Im Vortragsmodus kannst du das Dokument ab der aktuellen Leseposition automatisch scrollen lassen. Start und Pause findest du in der oberen Leiste. Das Tempo lässt sich am Desktop direkt in der Leiste und auf dem Smartphone in den Ansichtseinstellungen ändern. Der Browser merkt sich das zuletzt gewählte Tempo.
- Beim manuellen Scrollen oder beim Wechsel in den Hintergrund pausiert der Autoscroll. Am Dokumentende stoppt er automatisch.

## [v1.9.9](https://github.com/gollenia/theophilus/tree/v1.9.9) – 2026-12-31

### Neu

- Über MCP kannst du persönliche Aufgaben und Ideen suchen, lesen und direkt anlegen. Unter „Einstellungen → MCP“ kannst du die Lese- und Erstellrechte einzeln freigeben. Sie sind standardmäßig deaktiviert.
- Medien und Dateien lassen sich umbenennen. Bestehende Verknüpfungen bleiben erhalten.
- Eigene Kataloge erhalten über das Kontextmenü ein Emoji oder ein Lucide-Icon mit optionaler Hintergrundfarbe. Das Symbol erscheint in der Seitenleiste und in der Suche.

### Verbesserungen

- Der Dokumentbaum wird bei Seitenwechseln wiederverwendet. Änderungen in der Seitenleiste werden über Reverb und regelmäßige Abgleiche aktualisiert.
- Sammlungen laden bei Teilanfragen weniger Daten. Dashboards rufen Daten und externe Inhalte gezielt für die verwendeten Widgets ab.
- Die Katalogverwaltung und die durchsuchbare Auswahl teilen sich einen lokalen IndexedDB-Cache. Unveränderte Kataloge müssen nach einem Neuladen nicht erneut vollständig übertragen werden.
- Die Seitenleiste zeigt Icons und Aufklapppfeile unter „Extras“ im selben Stil wie im Dokumentbaum.

### Betrieb

- Die Docker-Compose-Konfiguration verwendet einen dynamischen PHP-FPM-Pool und aktiviert die Laravel-Optimierung beim Start des Webcontainers. Datenbankmigrationen laufen weiterhin im separaten Dienst „migrate“.

## [v1.9.8](https://github.com/gollenia/theophilus/tree/v1.9.8) – 2026-12-28

### Neu

- Mit dem Block „Gliederung“ kannst du dieselben Einträge als eingerückte Liste, verschachtelte Flächen, aufklappbaren Baum oder Baumdiagramm anzeigen. Im Editor mit Live-Vorschau lassen sich Text, Emojis und Lucide-Icons als Kennzeichnungen einfügen.
- Die App zeigt bei einem Update die Änderungen der neuen Version an. Das Docker-Image enthält die passenden Hinweise aus dem Changelog.

### Verbesserungen und Fehlerbehebungen

- Beim Einfügen und Ersetzen von Bildern im Dokument sowie beim Hochladen von Beitragsbildern wird der gewählte Medienordner berücksichtigt.
- Bei Unterseiten als Karten entfällt der zusätzliche Abstand zwischen Bild und Titel.
- Während eines Deployments lösen vorübergehend fehlgeschlagene Hintergrundanfragen keinen großflächigen Fehlerdialog mehr aus.

## [v1.9.7](https://github.com/gollenia/theophilus/tree/v1.9.7) – 2026-12-28

### Neu

- Musikblöcke unterstützen einen eigenen Liedablauf. Markierte Abschnitte lassen sich farblich unterscheiden, verschieben und mehrfach verwenden. Der ChordPro-Quelltext bleibt dabei erhalten.
- Beim Teilen eines Sammlungseintrags kannst du die Properties für die Empfänger schreibgeschützt einblenden. Bei bestehenden und neuen Freigaben bleiben sie standardmäßig verborgen.
- Lucide-Icons von Dokumenten und Sammlungen können einen farbigen Hintergrund erhalten. Die Farbe lässt sich auch über das Kontextmenü in der Sidebar ändern oder entfernen.

### Verbesserungen und Fehlerbehebungen

- Auf Smartphones stehen die Inhalte von Spaltenblöcken untereinander. Die Blockmenüs innerhalb der Spalten sind wieder erreichbar.
- Medien- und Dateiordner verwenden die gemeinsamen Dialoge der Anwendung. Auch Löschbestätigungen und Rückfragen beim internen Seitenwechsel erscheinen im vertrauten Design.

### Update

- Für die Sichtbarkeit von Properties in Freigaben und die Iconfarben sind zwei Datenbankmigrationen enthalten.

## [v1.9.6](https://github.com/gollenia/theophilus/tree/v1.9.6) – 2026-12-27

### Neu

- In Property-Blöcken kannst du Zahlen in Repeater-Listen und -Tabellen anhand einer weiteren Zahlen-Property umrechnen, multiplizieren, dividieren, addieren oder subtrahieren. So lassen sich etwa Zutatenmengen an die gewünschte Portionszahl anpassen. Die Originalwerte bleiben erhalten.
- Ausgewählte Repeater-Zeilen lassen sich als privates Projekt mit einer Unteraufgabe pro Zeile exportieren. Der Export übernimmt die angezeigten Werte und verknüpft das Projekt mit dem Dokument.
- Sammlungsfilter bieten je nach Feldtyp eine passende Eingabe, auch für Repeater-Felder. Katalogeinträge, Tags, Mehrfachauswahlwerte und verknüpfte Dokumente kannst du durchsuchen und auswählen. Bestehende Textfilter bleiben erhalten.

### Verbesserungen und Fehlerbehebungen

- Im Inspektor steht die Einheit von Repeater-Zahlenfeldern direkt unter dem Feldtyp.
- Die Dropdowns für Filter und Sortierung lassen die Seite beim Öffnen scrollbar. Karten und Titelbilder erzeugen keine eigenen Scrollbereiche mehr.
- Musikblöcke zeigen unbeschriftete ChordPro-Refrains auch bei Wiederholungen mit der Überschrift „Refrain“ an. Eigene Überschriften bleiben erhalten.

## [v1.9.5](https://github.com/gollenia/theophilus/tree/v1.9.5) – 2026-12-27

### Neu

- Zahlenfelder in Repeatern unterstützen eine feste Einheit oder eine eigene Einheit pro Zeile. So erscheint beispielsweise „125 g“ zusammen in der Liste. Formeln rechnen weiterhin mit dem Zahlenwert. Einheiten aus separaten Feldern kannst du manuell übernehmen.
- Beim Löschen eines ausgefüllten Repeater-Felds siehst du vor der Bestätigung, wie viele Zeilen betroffen sind. Andere Werte bleiben erhalten. Felder, die eine Formel benötigt, sind vor dem Löschen geschützt.

### Behoben

- Das Dokument lässt sich auch über Spaltenblöcken durchgehend scrollen. Bei wenig Platz stehen die Spalten untereinander.

## [v1.9.4](https://github.com/gollenia/theophilus/tree/v1.9.4) – 2026-12-27

### Neu

- Der integrierte Katalog **Länder** enthält 249 Länder und Gebiete mit Flaggen. Du kannst nach deutschen und englischen Namen sowie nach zweistelligen ISO-Codes suchen.
- Im Vortragsmodus kannst du ein zweispaltiges Layout einschalten. Strophen und Refrains bleiben nach Möglichkeit zusammen. Bei wenig Platz wechselt die Anzeige automatisch auf eine Spalte.

### Behoben

- Beim Öffnen eines Dokuments über einen Kurzlink werden die Vorlagen des Workspaces wieder in der Seitenleiste und in der Vorlagenauswahl angezeigt.

## [v1.9.3](https://github.com/gollenia/theophilus/tree/v1.9.3) – 2026-12-27

### Neu

- Im Inspektor des Spaltenblocks kannst du Trennlinien zwischen den Spalten einblenden. Standardmäßig sind sie ausgeschaltet.

### Verbesserungen

- Die Ansicht **Abgleich** heißt jetzt **Katalogabfrage**, die Standardansicht **Tabelle**. Bei einem eindeutigen Katalogfeld kannst du direkt loslegen. Als optionale Quelle stehen nur Sammlungen mit demselben Katalog zur Auswahl.
- Die Katalogabfrage zeigt ausgewählte Einträge mit Bild und Namen. Pro Treffer siehst du, wie viel vorhanden ist und was fehlt. Über das Menü kannst du die Anzahl fehlender Einträge begrenzen.
- Katalogverwaltung und Auswahlfelder durchsuchen auch die Synonyme des Zutatenkatalogs. Exakte Treffer in deiner Sprache stehen oben. So findest du „Ei“ auch über „Eier“.

## [v1.9.2](https://github.com/gollenia/theophilus/tree/v1.9.2) – 2026-12-26

### Neu

- Die Sammlungsansicht **Abgleich** vergleicht benötigte Katalogeinträge mit deiner Auswahl und einem optionalen Vorrat aus einer anderen Sammlung. Du siehst, wie viel übereinstimmt und was fehlt. Deine Auswahl und die Mindestübereinstimmung bleiben im Browser gespeichert.
- Sammlungsfilter können einzelne Repeater-Felder prüfen. Mit UND verknüpfte Bedingungen desselben Repeaters müssen auf dieselbe Zeile zutreffen.
- Im Inspektor kannst du für Property-Blöcke das Hinzufügen von Repeater-Einträgen sowie das Bearbeiten und Löschen per Kontextmenü getrennt freigeben.
- Vorlagen lassen sich an eine Sammlung binden. Damit kannst du deren Eigenschaften schon in der Vorlage auswählen.

### Update

- Für die Zuordnung von Vorlagen zu Sammlungen ist eine Datenbankmigration enthalten.

## [v1.9.1](https://github.com/gollenia/theophilus/tree/v1.9.1) – 2026-12-26

### Neu

- Kataloge findest du in der Seitenleiste und über die globale Suche. Per Rechtsklick kannst du Kataloge verwalten, Einträge umbenennen oder deaktivieren und eigene Einträge löschen.
- Die Katalogansicht zeigt die vorhandenen Felder als Spalten. Ein Klick auf einen Wert filtert die Liste. Über den Filter kannst du gezielt deaktivierte Einträge anzeigen.
- In Sammlungen kannst du für Kataloge und Beziehungen zwischen Einzel- und Mehrfachauswahl wechseln. Beim Wechsel zur Einzelauswahl bleiben bestehende Zuordnungen geschützt.

### Verbessert

- Medien, Dateien und Kataloge sind zunächst eingeklappt. Der Browser merkt sich den Zustand der einzelnen Bereiche.
- Der Zutatenkatalog zeigt übersetzte Kategorien auch in Filtern. Der Build prüft bei Paketupdates, ob entfernte IDs archiviert wurden.
- Neue Katalogeinträge können sich innerhalb eines Katalogs nicht mehr allein durch Groß- und Kleinschreibung der ID unterscheiden. Bestehende Referenzen bleiben erhalten.

## [v1.9.0](https://github.com/gollenia/theophilus/tree/v1.9.0) – 2026-12-25

### Neu

- Unter **Extras → Kataloge** kannst du pro Workspace eigene Kataloge mit mehrsprachigen Namen, Icons und Zusatzfeldern anlegen und per JSON oder CSV importieren und exportieren.
- Der mitgelieferte Zutatenkatalog nutzt Ingredient Icons. Eigene Übersetzungen und Zusatzfelder bleiben bei Paketupdates erhalten.
- Die Property **Katalog** steht auch in Repeatern zur Verfügung. Die durchsuchbare Auswahl zeigt Icons und Namen. Formeln können auf aktuelle Zusatzwerte zugreifen, etwa auf Kalorien pro 100 g.
- Property-Blöcke zeigen Repeater als Liste oder Tabelle. Im Inspektor bestimmst du Felder, Reihenfolge, Überschrift, Icons und Tabellenkopf. Für Katalogeinträge gibt es eine Detailansicht, für Tags, Mehrfachauswahl und Beziehungen eine Liste.

### Behoben

- Sammlungen und Diagramme laden Kataloge gebündelt. Beim Lesen über MCP werden Berechtigungen und Beziehungen für Formeln gemeinsam abgefragt.
- Gleichzeitige Änderungen an Katalogen, Dashboards, Board-Reihenfolgen, Tabellenspalten und Property-Einstellungen sind besser vor gegenseitigem Überschreiben geschützt. Doppelte Optionsnamen werden beim Anlegen verhindert.

### Update

- Beim Aktualisieren beide Datenbankmigrationen ausführen und offene Browser-Tabs neu laden. Bestehende Options-IDs und Verknüpfungen bleiben erhalten.

## [v1.8.11](https://github.com/gollenia/theophilus/tree/v1.8.11) – 2026-12-25

### Neu

- Die Editoren für ChordPro, Mermaid und LaTeX haben eine einklappbare Werkzeugleiste. Vorlagen übernehmen markierten Text. Mit Tab und Umschalt+Tab wechselst du zwischen Platzhaltern.
- Für Formeln kannst du im Inspektor eine klassische, serifenlose oder nichtproportionale Schrift wählen. Die Werkzeugleiste passt sich dem Modus für Mathematik, Chemie oder Einheiten an.
- Die Tabs der Aufgabenansicht zeigen die Anzahl der Aufgaben je Filter.

### Geändert

- In leeren Aufgabenlisten und im Posteingang sind Illustrationen und Hinweise größer und passen sich der Bildschirmbreite an.

## [v1.8.10](https://github.com/gollenia/theophilus/tree/v1.8.10) – 2026-12-25

### Neu

- Erledigte Aufgaben wandern standardmäßig nach 30 Tagen ins durchsuchbare Archiv. Im Profil kannst du die Frist ändern, die automatische Archivierung ausschalten oder das Archiv nach Bestätigung leeren. Einzelne Aufgaben lassen sich über das Kontextmenü archivieren und wiederherstellen.
- Für Unterseiten als Karten kannst du die Spaltenzahl automatisch bestimmen lassen oder eine bis vier Spalten wählen. Auf Wunsch steht der Titel direkt im Bild. Beitragsbilder lassen sich im ursprünglichen Seitenverhältnis ohne Zuschnitt anzeigen.
- Der Formeleditor bietet eigene Modi für Mathematik, Einheiten und Chemie mit passenden Eingabehilfen und Syntaxhervorhebung. Im Musikeditor kannst du die Tonart direkt in der Werkzeugleiste wählen.

### Geändert

- Bei neuen Codeblöcken öffnet sich der untere Editor direkt. Bestehende Blöcke bearbeitest du über das Stiftsymbol.
- Die Aufgabenansicht gruppiert erledigte Aufgaben nach Abschlussdatum. Im Kanban-Board bleiben sie sieben Tage sichtbar.
- Neue Illustrationen begleiten leere Aufgabenlisten, den Posteingang und die Ideenauswahl.

## [v1.8.9](https://github.com/gollenia/theophilus/tree/v1.8.9) – 2026-12-24

### Neu

- LaTeX, Mermaid und ChordPro bearbeitest du in einem höhenverstellbaren CodeMirror-Editor unter dem Dokument. Die Vorschau und der Inspektor bleiben dabei sichtbar.
- Bei der Bibelstellenauswahl kannst du nach Buch und Kapitel suchen. Im Dokument und im Dashboard-Widget wählst du die Stelle direkt im Inspektor aus.

### Geändert

- Diagramme im Workspace- und Sammlungsdashboard verwenden dieselben Einstellungen im Inspektor wie Diagrammblöcke im Dokument.
- Die Marginalien stehen unter den Blockeinstellungen und sind bei leeren Blöcken ohne Marker und Randnotizen zunächst eingeklappt. Vorhandene Randnotizen werden mit ihrer Anzahl angezeigt.

## [v1.8.8](https://github.com/gollenia/theophilus/tree/v1.8.8) – 2026-12-24

### Neu

- Über das Plus neben den Ansichten kannst du einer Sammlung ein Dashboard hinzufügen. Es bietet dieselben Widgets wie das Workspace-Dashboard und hat ein eigenes, gemeinsames Layout.
- Die aktuelle Sammlung ist als Datenquelle vorausgewählt. Pro Widget kannst du eine andere Sammlung desselben Workspaces auswählen. Für die Auswertung gelten nur die Filter des jeweiligen Widgets.
- Wenn du die Dashboard-Ansicht entfernst und später wieder hinzufügst, bleiben Widgets und Layout erhalten.

### Geändert

- Bei Sammlungen steht das Icon jetzt wie bei normalen Seiten neben dem Titel. Die zusätzliche Beschriftung „Sammlung“ entfällt.
- Die README ist jetzt auf Englisch und beschreibt die aktuellen Funktionen sowie die Einrichtung mit PostgreSQL und Reverb.

## [v1.8.7](https://github.com/gollenia/theophilus/tree/v1.8.7) – 2026-12-24

### Neu

- Textfelder schlagen beim Tippen bereits vorhandene Werte derselben Spalte vor. Mit den Pfeiltasten wechselst du weiterhin zwischen den Zellen.
- Du kannst die Titelspalte pro Collection umbenennen und ihre Fixierung aufheben. Bei Eigenschaften mit Icon kannst du den Namen im Spaltenkopf ausblenden.

### Geändert

- In der Listenansicht bleibt jeder Eintrag zunächst einzeilig. Auf dem Desktop stehen die ausgewählten Eigenschaften in ausgerichteten Spalten. Auf dem Smartphone siehst du die Details beim Aufklappen.
- Die Tabelle hat keinen äußeren Rahmen mehr. Über das Plus am rechten Rand fügst du eine Eigenschaft hinzu.
- Der Eingabedialog für Repeater zeigt nur noch „Abbrechen“ und „Speichern“.

### Behoben

- Beim Überschreiben einer Zahl bleiben keine alten Nachkommastellen stehen.
- Die Tabelle warnt nur noch, wenn der Server beim Speichern einen Versionskonflikt meldet. Der Hinweis nennt die betroffene Eigenschaft.

## [v1.8.6](https://github.com/gollenia/theophilus/releases/tag/v1.8.6) – 2026-12-24

### Neu

- Die Listenansicht für Collections ist wieder verfügbar. Auf dem Smartphone kannst du die Details eines Eintrags aufklappen. Auf breiten Bildschirmen siehst du mehr Felder auf einen Blick.
- Du kannst die einzelnen Zeilen eines Repeaters direkt als Diagramm darstellen, zum Beispiel den Gewichtsverlauf über mehrere Trainingseinheiten. Das funktioniert auch im Dashboard und im Diagrammblock.
- Formeln zeigen schon beim Eingeben eine Vorschau. Bei Repeatern siehst du auch Anzahl, Summe, Durchschnitt, Minimum und Maximum direkt im Eingabedialog.

### Geändert

- In der Tabelle bleiben die Spaltenüberschriften beim Scrollen sichtbar. Mit den Pfeiltasten kannst du Eingaben übernehmen und zur nächsten Zelle springen.
- Beim Bearbeiten großer Collections berechnet der Server Formeln effizienter und die Tabelle lädt gezielt die betroffenen Werte nach.

### Behoben

- Datumsfelder in Repeatern lassen sich wieder über die Datumsauswahl bearbeiten.

## [v1.8.5](https://github.com/gollenia/theophilus/releases/tag/v1.8.5) – 2026-12-23

### Neu

- Repeater können pro Eintrag eine Formel berechnen, etwa Gewicht mal Wiederholungen. Die Ergebnisse lassen sich in weiteren Formeln zusammenfassen.
- Für die Zellenvorschau kannst du ein Feld und den ersten oder letzten Wert, die Summe, den Durchschnitt, das Minimum oder das Maximum wählen. Einheit und Anzahl der Einträge lassen sich zusätzlich anzeigen.
- Im Diagrammblock und im Dashboard kannst du Zahlen- und Formelfelder aus Repeatern direkt als Messwerte auswählen. So lässt sich etwa die Summe der Höhenmeter pro Monat als Linie darstellen.

### Geändert

- In der Tabellenansicht findest du die Einstellungen für Collection und Property in zwei Tabs im Inspektor. Die einzelnen Bereiche lassen sich aufklappen. Repeater-Felder kannst du dort sortieren und einzeln bearbeiten.
- Ein Klick auf eine Repeater-Zelle öffnet die Tabelle der Einträge. Zum Hinzufügen und Bearbeiten öffnet sich ein eigenes Formular. Nach dem Speichern oder Abbrechen kehrst du zur Übersicht zurück.
- Der Formeleditor zeigt Feldnamen an und schlägt passende Felder und Funktionen vor. Über die Code-Ansicht kannst du den ursprünglichen Ausdruck bearbeiten.

## [v1.8.4](https://github.com/gollenia/theophilus/releases/tag/v1.8.4) – 2026-12-23

### Neu

- Mit dem Property-Typ „Repeater“ kannst du mehrere Einträge in einer Tabellenzelle erfassen. Du kombinierst Text, Zahlen, Ja/Nein-Felder, Datumsfelder und Auswahllisten und kannst die Einträge auch am Smartphone bearbeiten und verschieben.
- Im Formeleditor kannst du Einträge zählen, Summen, Mittelwerte, Minima und Maxima berechnen und mehrere Zahlenfelder pro Zeile miteinander verrechnen. So lässt sich zum Beispiel das Trainingsvolumen aus Gewicht und Wiederholungen ermitteln.

### Geändert

- Liniendiagramme übernehmen die gemeinsame Einheit der Messreihen für Achse und Tooltip. Bei Messreihen mit Einheit passt sich die Skala den Werten an. Tage ohne Messwerte werden bei reinen Messreihen übersprungen.
- Der Fortschrittsbalken bei App-Updates ist jetzt grau und bewegt sich langsamer.

## [v1.8.3](https://github.com/gollenia/theophilus/releases/tag/v1.8.3) – 2026-12-23

### Neu

- Im Kalender lassen sich Google-Kalender, Seitenerinnerungen, Aufgaben mit Zieldatum und Collection-Termine einzeln einblenden. Die Auswahl bleibt pro Benutzer im Browser gespeichert.
- Die Postbox zeigt die Zahl ungelesener Nachrichten und eine Vorschau der drei neuesten Einträge. Per Rechtsklick oder langem Drücken kannst du Nachrichten markieren, auf ungelesen setzen oder löschen.
- Seitenerinnerungen lassen sich direkt im Posteingang erneut planen. Bei Aufgabenerinnerungen kannst du das Zieldatum ändern.
- Die Befehlspalette öffnet Postbox, Kalender, Aufgaben, Ideen, Tags und das zuletzt besuchte andere Dokument.

### Geändert

- Aufgaben erscheinen auch am Desktop als Karten mit einem farbigen Rand für den Workspace. Die Filter unterstützen die Suche. Auf dem Smartphone zeigt ein kleiner Kreis den Fortschritt.
- Workspaces stehen in der Seitenleiste zu zweit nebeneinander. Auf dem Smartphone haben Termine größere Schaltflächen und Dashboard-Widgets mehr Platz.

### Behoben

- Nach der Update-Bestätigung wartet die App auf die Installation und Aktivierung des Service Workers. Ein animierter Balken zeigt die Wartezeit an. Dadurch entfällt die zweite Aufforderung beim Neuladen.

### Hinweis für den Betrieb

- Die neue Datenbankmigration ergänzt die Spalte `flagged` für bestehende und neue Postbox-Nachrichten.

## [v1.8.2](https://github.com/gollenia/theophilus/releases/tag/v1.8.2) – 2026-12-22

### Geändert

- Auf dem Smartphone kannst du die Seitenleiste vom linken Rand hereinziehen und wieder wegwischen. Das Profil sitzt oben, die Einträge im Seitenbaum sind größer.
- Aufgaben und Unteraufgaben erscheinen auf kleinen Bildschirmen als Karten. Im Projekt kannst du direkt zwischen Liste, Kanban und Gantt wechseln.
- Im Kalender wechselst du per Wischgeste zwischen Wochen oder Monaten. Eine schmalere Zeitspalte und mehrzeilige Termintitel schaffen Platz in der Wochenansicht.
- Postbox und Ideen zeigen auf dem Handy zuerst die Liste. Ein Tipp öffnet die Nachricht oder den Editor in voller Breite. Aufgabenerinnerungen enthalten einen Link zur Aufgabe.
- Tags lassen sich leichter antippen. Die Detailansicht zeigt auch lange Namen vollständig an.

### Behoben

- Beim Zurückgehen zur Postbox werden Lesestatus und Nachrichtenzähler aktualisiert.
- Beim Verlassen des Ideeneditors wird das Speichern ausstehender Änderungen sofort angestoßen. Suche und Listenposition bleiben beim Zurückgehen erhalten.

## [v1.8.1](https://github.com/gollenia/theophilus/releases/tag/v1.8.1) – 2026-12-22

### Geändert

- Auf Smartphones öffnet sich die Navigation über die volle Breite. Postbox, Kalender, Aufgaben, Ideen und Tags bleiben unten über dem Profil erreichbar, während du durch die Seiten scrollst.
- Im Profil kannst du dein Bild direkt nach der Auswahl hochladen. Flaggen erleichtern die Auswahl von Sprache und Regionalformat.
- Die MCP-Einstellungen zeigen Lese- und Schreibrechte für alle Workspaces in einer Tabelle mit farbigen Workspace-Symbolen.
- Bei fehlgeschlagenen Testmails zeigt der SMTP-Dialog verfügbare Fehlercodes und erkannte, bereinigte Meldungen an. Die Verbindungsart für Port 465 heißt jetzt SSL/TLS.

### Behoben

- Beim Speichern der SMTP-Einstellungen aus einem Dokument heraus konnte eine Weiterleitung fälschlich einen HTTP-405-Fehler auslösen.
- Lange Menüeinträge in der Benutzerverwaltung bleiben lesbar. Die Löschaktion im Aufgabeninspektor ist farblich hervorgehoben.

### Hinweis zum Update

- Die Migration ergänzt das optionale Feld `smtp_settings.test_error`. Docker Compose führt sie bei aktiviertem `MIGRATE_ON_START` aus. Bei manuellen Updates führe `php artisan migrate --force` aus und starte die Queue-Worker mit der neuen Version neu.

## [v1.8.0](https://github.com/gollenia/theophilus/releases/tag/v1.8.0) – 2026-12-22

### Neu

- Unter **Einstellungen → Benutzer** kannst du zwischen Deutsch und Englisch wechseln. Das Regionalformat für Datum, Uhrzeit und Zahlen wählst du unabhängig davon aus.
- Die Sprachwahl gilt auch für den Blockeditor, Aufgaben, Kalender, Sammlungen, Dashboards, Ideen und den Posteingang. Eigene Inhalte und Bezeichnungen bleiben erhalten.
- Die Landingpage, die Anmeldung und die Ersteinrichtung verwenden die bevorzugte unterstützte Browsersprache. Ohne passende Sprache erscheint die Oberfläche auf Deutsch.

### Geändert

- Hintergrundaufträge berücksichtigen die Sprache der jeweiligen Person und stellen den vorherigen Sprachkontext anschließend wieder her.
- Der Editor und die Formelprüfung erkennen Fehler anhand fester Kennungen. Dadurch bleibt die Fehlerbehandlung beim Sprachwechsel gleich.

### Hinweis zum Update

- Eine Migration ergänzt `users.regional_format` mit dem Standardwert `de-AT`. Docker Compose führt sie beim Start aus, sofern `MIGRATE_ON_START` aktiviert ist. Bei manuellen Updates führe `php artisan migrate --force` aus.

## [v1.7.2](https://github.com/gollenia/theophilus/releases/tag/v1.7.2) – 2026-12-22

### Geändert

- Im Inspektor lassen sich mehrere Karten gleichzeitig öffnen. Dokumente, Blöcke, Sammlungen, Dashboards und Aufgaben verwenden das gleiche Layout.
- Bei Seiten kannst du das Erinnerungsdatum direkt im Kalender auswählen. Beim Anlegen von Aufgaben bleibt der Speichern-Button auch auf kleinen Bildschirmen erreichbar.
- Die Befehlspalette öffnet die Tag-Auswahl der aktuellen Seite. Neben vorhandenen Tags ersetzt ein kleines Tag-Plus-Symbol den beschrifteten Button.
- Sidebar und Breadcrumbs zeigen dasselbe farbige Workspace-Icon. Das Profilmenü zeigt zusätzlich die Benutzerrolle.
- Horizontale und vertikale Scrollleisten sind in der gesamten App dezenter.

## [v1.7.1](https://github.com/gollenia/theophilus/releases/tag/v1.7.1) – 2026-12-21

### Behoben

- Timer und Fortschrittsbalken des Audioplayers folgen der Wiedergabeposition auch beim Spulen, Pausieren und erneuten Abspielen.

### Geändert

- Audiotranskripte sind zunächst eingeklappt und lassen sich pro Block ein- und ausblenden.
- Die Tag-Übersicht gruppiert Tags nach Gültigkeitsbereich und Workspace. In der Einzelansicht zeigen die Fundstellen die Seiten-Icons. Über das Workspace-Icon rechts kannst du die Liste direkt filtern.
- Die Breadcrumbs zeigen die Icons der Seiten und Sammlungen. Bei wenig Platz bleiben übergeordnete Seiten über ein Menü erreichbar.
- Tags, Aufgaben und Suche nutzen die gemeinsame Workspace-Auswahl. Das Löschen von Tags und das Verwerfen von Aufnahmen werden im selben Dialogstil bestätigt.

## [v1.7.0](https://github.com/gollenia/theophilus/releases/tag/v1.7.0) – 2026-12-21

### Hinzugefügt

- Über das Tag-Symbol neben Aufgaben und Ideen verwaltest du persönliche, Workspace- und globale Tags mit Icon und Farbe. Die Einzelansicht zeigt alle Fundstellen, auf die du Zugriff hast.
- Im Editor öffnet `#` die Suche nach gemeinsamen Tags. Du kannst auch ganze Blöcke oder markierte Textstellen mit Tags verknüpfen.
- Persönliche Tags funktionieren auch mit Leserechten. Geht eine markierte Textstelle bei einer Überarbeitung verloren, bleibt der Auszug privat als „Verwaist“ erhalten. Du kannst ihn neu zuordnen oder entfernen.
- Die neue Sammlungseigenschaft „Tags“ zeigt direkt die Tags des Artikels. Änderungen sind in beiden Ansichten sichtbar.

### Geändert

- Aufgaben verwenden dieselben persönlichen Tags wie Artikel. Bestehende Multi-Select-Felder und farbige Textmarkierungen bleiben erhalten.

### Hinweise zum Update

- Die Datenbankmigration übernimmt bestehende Aufgaben-Tags samt Farben und Zuordnungen. Bei getrennten PostgreSQL-Rollen benötigt die Webanwendung Lese- und Schreibrechte auf `tags`, `tag_task` und `tag_links` sowie Nutzungsrechte für die zugehörigen Sequenzen.
- Vor einem Rollback die Datenbank sichern. Das alte Schema kann nur persönliche Aufgaben-Tags und ihre Aufgabenzuordnungen übernehmen.

## [v1.6.0](https://github.com/gollenia/theophilus/releases/tag/v1.6.0) – 2026-12-21

### Hinzugefügt

- Aufgaben mit Unteraufgaben lassen sich als Projekt in einer Liste, auf einem Kanban-Board oder im Gantt-Diagramm öffnen. Im Projekt kannst du die Zeiträume direkt im Gantt verschieben und anpassen.
- Unteraufgaben unterstützen Beginn und Ende, Fortschritt, Farben, Abhängigkeiten, eine verknüpfte Seite und Anhänge. Offene Vorgänger verhindern das Abhaken. Die letzte erledigte Unteraufgabe schließt das Projekt ab und löst gegebenenfalls die nächste Wiederholung aus.
- Der Projektblock zeigt eine Übersicht, eine Checkliste oder ein Gantt-Diagramm. Aufzählungen und Checklisten lassen sich in Projekte umwandeln.
- In „Ideen“ kannst du persönliche Notizen und Sprachaufnahmen workspaceübergreifend erfassen, durchsuchen und später mit ihren Aufnahmen in eine Seite umwandeln.
- Die Befehlspalette öffnet sich mit Strg+Shift+K oder über „Befehle“ im Benutzermenü. Sie zeigt zuletzt verwendete Befehle und Aktionen für die aktuelle Seite. Strg+K bleibt der Suche vorbehalten.

### Geändert

- Sammlungen und Projekte verwenden dieselbe Gantt-Ansicht. Wochenspalten zeigen den vollständigen Zeitraum.
- Die mobile Editorleiste nutzt die gesamte Breite und bietet direkten Zugriff auf Codeblöcke und Bibelstellen.
- Ein Dialog macht verfügbare Updates sichtbar. Vor dem Neuladen prüft die App unter anderem laufende Aufnahmen und ungespeicherte Änderungen.

### Hinweise zum Update

- Die Version enthält vier Datenbankmigrationen. Bei getrennten PostgreSQL-Rollen benötigt die Webanwendung Lese- und Schreibrechte auf den neuen Tabellen sowie Nutzungsrechte für die zugehörigen Sequenzen.

## [v1.5.1](https://github.com/gollenia/theophilus/releases/tag/v1.5.1) – 2026-12-20

### Behoben

- Auf Touchgeräten lassen sich Blöcke über eine Werkzeugleiste oberhalb der Tastatur einfügen. Über „…“ öffnet sich die durchsuchbare Blockauswahl. Bei markiertem Text zeigt die Leiste Formatierungswerkzeuge an.

### Geändert

- Im Seiteninspektor steht die Erinnerung jetzt unter dem Beitragsbild und den Dokumenteninfos.

## [v1.5.0](https://github.com/gollenia/theophilus/releases/tag/v1.5.0) – 2026-12-20

### Hinzugefügt

- Persönliche Aufgaben lassen sich als Liste oder Kanban-Board anzeigen, durchsuchen, filtern und manuell sortieren. Sie können einem Workspace zugeordnet werden und bleiben für andere Mitglieder privat.
- Aufgaben unterstützen Unteraufgaben, farbige Tags, Anhänge, verknüpfte Seiten und Sammlungseinträge sowie ein Zieldatum mit optionaler Uhrzeit. Erinnerungen erscheinen zum gewählten Zeitpunkt in der Postbox.
- Wiederkehrende Aufgaben folgen einem festen Zeitplan oder dem Erledigungsdatum. Bei einem festen Zeitplan werden verpasste Termine übersprungen.
- Das persönliche Dashboard zeigt Aufgaben aus allen Workspaces und allgemeine Aufgaben. Workspace-Dashboards bieten eine Aufgabenliste und ein Kanban-Board für den jeweiligen Workspace.
- Seiten können im Inspektor ein Erinnerungsdatum erhalten. Die Erinnerung erscheint im Hauptkalender und am gewählten Tag in der Postbox.
- Für jede Datumseigenschaft einer Sammlung lässt sich „Im Kalender anzeigen“ einzeln aktivieren.
- Neue Dashboard-Widgets zeigen Wetter, Uhrzeit, einen kleinen Kalender oder eine persönliche Begrüßung. Im Profil lassen sich Vor- und Nachname hinterlegen.

### Geändert

- Die Postbox unterstützt persönliche Benachrichtigungen ohne Workspace. Nur der jeweilige Empfänger kann sie sehen.
- Der Hauptkalender bündelt lokale Termine und Google-Kalender. Alle Kalenderansichten verwenden dezentere Trennlinien.
- Dashboards, PDF-Exporte und das Kopieren von Seiten und Sammlungen benötigen weniger Datenbankabfragen. Auch Sortierung und Dateiverweise werden gebündelt verarbeitet.
- Der Compose-Stack verwendet standardmäßig die Bibel-API v1.1.0.

### Hinweise zum Update

- Seit v1.4.4 sind acht Datenbankmigrationen hinzugekommen. Bei deaktivierter automatischer Migration nach dem Update `php artisan migrate --force` ausführen.
- Für Erinnerungen muss der Laravel-Scheduler laufen. Der Compose-Stack enthält den Dienst `scheduler`.

## [v1.4.4](https://github.com/gollenia/theophilus/releases/tag/v1.4.4) – 2026-12-19

### Hinzugefügt

- Das Widget „Landkarte“ zeigt Orte aus einer Sammlung und verlinkt die zugehörigen Einträge.
- Das Widget „Kennzahl“ zählt Einträge oder berechnet Summe, Durchschnitt, Minimum und Maximum aus einer gefilterten Sammlung.
- Das Widget „Bibelstelle“ zeigt einen ausgewählten Vers, einen Abschnitt oder einen täglich wechselnden Vers. Bis die Bibel-API einen Tagesvers liefert, bestimmt die App ihn anhand des lokalen Datums.
- Die Widget-Auswahl bietet eine Suche, Symbole und eine schematische Vorschau.

### Geändert

- Das Dashboard passt die Spalten an die verfügbare Breite an, auch wenn Seitenleisten oder der Inspektor geöffnet werden. Widgets lassen sich direkt am Widget entfernen.
- Bei Verbindungsproblemen in Dokumenten und Sammlungen zeigt das Wolkensymbol den Status an. Hinweise zu lokalen Entwürfen bleiben bei bloßen Leerzeichen oder leeren Absätzen aus.
- Beschriftete Strophen im Musikblock haben mehr Abstand zueinander.

### Behoben

- Die Blocksuche nach Eingabe von `/` übernimmt die Buchstaben in der richtigen Reihenfolge. Das Blockzitat ist wieder auffindbar.
- Beim Einfügen im Musikeditor bleibt der Cursor an der bearbeiteten Stelle.
- TypeScript-Importe funktionieren auch auf Dateisystemen, die Groß- und Kleinschreibung nicht unterscheiden.

## [v1.4.3](https://github.com/gollenia/theophilus/releases/tag/v1.4.3) – 2026-12-18

### Behoben

- Das Dashboard berechnet die Höhe der Widgets auf mobilen Geräten korrekt.

## [v1.4.2](https://github.com/gollenia/theophilus/releases/tag/v1.4.2) – 2026-12-18

### Geändert

- Bildvarianten auf S3-kompatiblem Speicher werden nach einer Berechtigungsprüfung über kurzzeitig signierte URLs direkt ausgeliefert. URLs werden kurz wiederverwendet; der Browser darf Bilder privat zwischenspeichern.
- Neue Bildvarianten entstehen nach dem Upload über die Queue. Die Datenbank merkt sich vorhandene Varianten, um wiederholte Speicherabfragen zu vermeiden.
- Artikel-Icons stehen neben der Überschrift, auch bei Titelbildern und freigegebenen Artikeln.
- Der Compose-Stack verwendet PostgreSQL als Standard und enthält keinen MariaDB-Dienst mehr. Das bisherige MariaDB-Volume wird nicht gelöscht.

### Behoben

- Bei schneller Eingabe nach `/` im Editor werden die ersten Zeichen nicht mehr vertauscht.

### Hinweise

- Eine Datenbankmigration legt die Tabelle für Bildvarianten an. Bereits vorhandene Varianten werden beim ersten Abruf erfasst. Für die Vorbereitung neuer Varianten muss die Queue laufen.
- Signierte Bild-URLs sind bis zu vier Minuten gültig; danach kann eine neue URL ausgegeben werden.

## [v1.4.1](https://github.com/gollenia/theophilus/releases/tag/v1.4.1) – 2026-12-18

### Hinzugefügt

- Ein Migrationsbefehl überträgt die bestehende MariaDB-Datenbank nach PostgreSQL. Er bietet eine Vorschau, benötigt für die Übertragung den Wartungsmodus und verweigert ein nicht leeres Ziel.
- Der Compose-Stack stellt dem Migrationsbefehl die PostgreSQL-Verbindung bereit. Die Anwendung bleibt bis zur gesonderten Umstellung auf MariaDB.

## [v1.4.0](https://github.com/gollenia/theophilus/releases/tag/v1.4.0) – 2026-12-18

### Hinzugefügt

- PostgreSQL wird als Datenbank unterstützt und im Compose-Stack mit eigenem Volume neben MariaDB vorbereitet.
- Dauerhafte Dateien können auf S3-kompatiblem Speicher abgelegt werden. Ein Migrationsbefehl kopiert lokale Dateien und prüft ihre SHA-256-Prüfsummen; temporäre Dateien und Schlüssel bleiben lokal.
- Downloads und Audio aus S3 nutzen kurzzeitig signierte URLs. Audio unterstützt das Springen per HTTP-Range-Request.

### Geändert

- Suche, Sammlungssortierung und Kalenderabfragen funktionieren mit PostgreSQL. Die Testsuite prüft zusätzlich PostgreSQL.
- Der PDF-Worker kann Bilder aus S3 laden. Er erhält dafür ausgehenden Netzwerkzugriff.

### Hinweise

- MariaDB und lokaler Dateispeicher bleiben die Standardeinstellung. Die Übertragung nach PostgreSQL und S3 erfolgt gesondert und manuell.
- Vor dem Deployment des Compose-Stacks muss `POSTGRES_PASSWORD` gesetzt werden. Eine Migration erweitert den zulässigen SMTP-Portbereich.

## [v1.3.1](https://github.com/gollenia/theophilus/releases/tag/v1.3.1) – 2026-12-18

### Geändert

- Das Countdown-Widget wählt bei einer Sammlung ohne festgelegte Seite automatisch den nächsten gültigen Termin ab heute. Eine bestimmte Seite kann weiterhin ausgewählt werden.
- Die Trennlinien der Google- und Sammlungskalender verwenden dezentere, an den hellen und dunklen Modus angepasste Farben.

## [v1.3.0](https://github.com/gollenia/theophilus/releases/tag/v1.3.0) – 2026-12-17

### Hinzugefügt

- Ein persönliches Dashboard bündelt Workspaces und Widgets über Workspace-Grenzen hinweg. Layout und Breite werden pro Benutzer gespeichert.
- Neue Widgets bieten Lesezeichen mit Favicons oder frei gewählten Icons, einen Hexadezimal-Dezimal-Umrechner und einen Countdown für manuell gewählte Termine, Sammlungseinträge oder Google-Kalendertermine.
- Die installierte PWA zeigt bei geöffneter App die Anzahl ungelesener Posteingangseinträge am App-Icon, sofern der Browser dies unterstützt.
- Kreisdiagramme unterstützen neben Eigenschaften und Wertebereichen auch individuell gefilterte Tortenstücke.

### Geändert

- Dashboards besitzen einen Inspektor für das ausgewählte Widget. Überschrift, Icon und Rahmen lassen sich anpassen; ein 24-Pixel-Raster erleichtert das Anordnen und Vergrößern.
- Kalenderseiten und Kalenderansichten von Sammlungen verwenden den ReUI-Kalender. Der Countdown kann Google-Termine in einer Kalenderansicht auswählen und zeigt das gewählte Datum an.
- Die Diagrammkonfiguration verwendet verständlichere Einstellungen und den ReUI-Filter. Beispielvorlagen für interaktive Blöcke erscheinen nicht mehr im Einfügen-Menü; bestehende Inhalte bleiben darstellbar.
- Textglättung, Transkriptaufbereitung, Vorschläge für Sammlungseigenschaften und Audiotranskription verwenden das Laravel AI SDK mit den bestehenden persönlichen Einstellungen.

### Hinweise

- Zwei Datenbankmigrationen ergänzen persönliche Dashboard-Einstellungen und die gespeicherte Dashboard-Breite. Bestehende Widget-Positionen können sich durch das neue Raster verschieben.
- Das PWA-Badge wird bei geschlossener App nicht im Hintergrund aktualisiert.

## [v1.2.6](https://github.com/gollenia/theophilus/releases/tag/v1.2.6) – 2026-12-16

### Hinzugefügt

- Die Breite der Desktop-Seitenleiste lässt sich per Maus und Tastatur verändern und wird im Browser gespeichert.
- Dokumente und Editorblöcke lassen sich über neue Tastenkombinationen anlegen, umbenennen, anpinnen, verschieben und bearbeiten. Die zugehörigen Kontextmenüs zeigen die Kürzel für die jeweilige Plattform an.
- Interaktive Inhalte unterstützen Ablaufdiagramme mit Schritten und Verbindungspfeilen; der MCP-Katalog und die Validierung berücksichtigen die neuen Elemente.
- Das Sammlungstabellen-Widget bietet einen direkten Link zur Sammlung.

### Geändert

- Collections und Datenbanken heißen in der Oberfläche „Sammlungen“; Favoriten erscheinen als „Angepinnt“.
- Das Seitenbaum-Menü unterscheidet zwischen neuer Seite und neuer Unterseite. Property-Formulare lassen sich mit Enter bestätigen und mit Escape schließen.
- Die Landingpage zeigt bei deaktiviertem Preisangebot keine Jahresabrechnung und einen Preis von null Euro.

### Behoben

- Markdown-Formatierung verändert keine Zeichenfolgen wie `__init__.py` innerhalb von Inline-Code.
- Angepinnte Dokumente werden auch bei Dokumenten mit Kurzadresse korrekt aktualisiert. Die Druck-Tastenkombination wird vor Editor-Feldern abgefangen.

## [v1.2.5](https://github.com/gollenia/theophilus/releases/tag/v1.2.5) – 2026-12-16

### Hinzugefügt

- Theophilus kann auf unterstützten Geräten als PWA installiert werden. Das App-Icon zeigt das weiße Symbol auf violettem Grund; Android erhält eine maskierbare Variante für den Homescreen.

### Behoben

- Das Theophilus-Favicon wird anhand der vom Browser gemeldeten Systemeinstellung ausdrücklich ausgewählt. Dokument- und Collection-Icons behalten Vorrang.

### Hinweise

- Die PWA nutzt den bestehenden Service Worker; Dokumentinhalte sind dadurch nicht automatisch offline verfügbar.

## [v1.2.4](https://github.com/gollenia/theophilus/releases/tag/v1.2.4) – 2026-12-16

### Behoben

- Das Theophilus-Favicon verwendet für helle und dunkle Browseransichten SVG-Pfade statt Schriftzeichen und ist damit nicht mehr von der verfügbaren Schriftart abhängig. Aktualisierte URLs umgehen ältere Cache-Einträge.

## [v1.2.3](https://github.com/gollenia/theophilus/releases/tag/v1.2.3) – 2026-12-16

### Geändert

- Auf Smartphones werden die Breadcrumbs in der Topbar ausgeblendet. Lange Dokumenttitel in der Workspace-Übersicht bleiben innerhalb der verfügbaren Breite.
- Für den dunklen Browsermodus wird eine separate helle Favicon-Grafik verwendet; Dokument- und Collection-Icons bleiben erhalten.
- Die Landingpage zeigt das neue Logo und ergänzt die satirische Preistabelle um eine Jahresabrechnung, einen fiktiven KI-Chat und eine Zufriedenheitsumfrage. Texte und Kundenstimmen wurden überarbeitet.
- Die CI installiert die im pnpm-Lockfile festgelegten Abhängigkeiten.

## [v1.2.2](https://github.com/gollenia/theophilus/releases/tag/v1.2.2) – 2026-12-16

### Hinzugefügt

- MCP kann vollständige Arrays nativer Plate-Blöcke für neue Dokumente und Änderungen vorschlagen. Anhängen und vollständiges Ersetzen bleiben an Berechtigungen, Versionsprüfung und Freigabe im Posteingang gebunden.
- Markdown-Codeblöcke, Mermaid-Diagramme sowie Block- und Inline-Formeln werden bei fehlender Formatangabe erkannt und in bearbeitbare Blöcke umgewandelt. Expliziter Klartext bleibt erhalten.
- Zitatblöcke bieten eine optionale, direkt bearbeitbare Autorenangabe. Sie erscheint auch in der Lese- und Druckansicht sowie im PDF.
- Der Unterseitenblock kann im Inspektor eine andere Seite desselben Workspaces als Ausgangspunkt verwenden und berücksichtigt dabei die Zugriffsrechte.
- Neue Posteingangsnachrichten können bei inaktivem Tab eine Browser-Benachrichtigung und einen Hinweis im Tab anzeigen. Vorschläge lassen sich auch freigeben, ohne sie sofort zu öffnen.
- Die Einstellungen enthalten einen Bereich „Über“ mit Informationen und Versionsnummer. Neu über MCP erstellte Dokumente erhalten einen Herkunftshinweis.

### Geändert

- Auf mobilen Geräten öffnet sich die Seitenleiste als überlagernder Drawer und verschwindet geschlossen vollständig.
- Enter im Artikeltitel setzt den Cursor in einen neuen Absatz am Anfang des Dokuments. Suchfelder im PagePicker werden beim Schließen zurückgesetzt.
- Das neue Favicon passt sich der hellen oder dunklen Farbvorgabe des Browsers an. Das Cloud-Symbol erscheint bei Verbindungsproblemen; andere Speicherfehler behalten einen eigenen Hinweis.
- Hintergrundaktualisierungen des Posteingangs lösen keine unnötige Warnung zu ungespeicherten Dokumentänderungen mehr aus.

### Hinweise

- Eine Datenbankmigration ergänzt die Herkunftskennzeichnung. Früher über MCP erstellte Dokumente können nicht zuverlässig nachträglich erkannt werden.
- Der ICO-Fallback des Favicons bleibt schwarz; der Farbwechsel erfordert SVG-Favicon-Unterstützung.

## [v1.2.1](https://github.com/gollenia/theophilus/releases/tag/v1.2.1) – 2026-12-15

### Hinzugefügt

- Markierter Text kann über die Linkauswahl mit internen Dokumenten und gefundenen Textstellen verknüpft werden.
- Interaktive Inhalte unterstützen das bestehende Gauge-Diagramm, einen gestalteten Fortschrittsbalken sowie dynamische Listen mit `map`, `filter`, `reduce`, `range`, seedbasiertem `random` und den Konstanten `pi` und `e`.
- MCP kann Formelblöcke aus LaTeX erstellen. Für Chemie stehen mhchem-Ausdrücke wie `\ce{H2O}` zur Verfügung.

### Behoben

- Beim Trennen einer Google-Kalenderverbindung entsteht keine Weiterleitungsschleife mehr.

### Hinweise

- Berechnete Listen unterstützen Zahlen oder Texte und sind auf 100 Elemente begrenzt; `reduce` liefert eine Zahl. Die Ausdrücke führen keinen beliebigen JavaScript-Code aus.

## [v1.2.0](https://github.com/gollenia/theophilus/releases/tag/v1.2.0) – 2026-12-15

### Hinzugefügt

- Interaktive Dokumentblöcke auf Basis von json-render bieten unter anderem Eingaben, Berechnungen, Diagramme, Lernaufgaben und datenabhängige SVG-Grafiken. Die Inhalte werden im Dokument gespeichert und funktionieren ohne KI-Verbindung.
- MCP-Assistenten können den unterstützten Katalog abrufen und interaktive Blöcke in Dokumenten vorschlagen oder bestehende Blöcke ändern. Die Vorschläge werden geprüft und erst nach Freigabe im Posteingang übernommen.
- Über MCP können Lucide-Dokumenticons vorgeschlagen werden. Das Icon ist vor der Freigabe im Posteingang sichtbar; zwischenzeitliche Icon-Änderungen werden vor dem Überschreiben geschützt.

### Geändert

- Vortragsmodus, PDF-Export und Drucken befinden sich im Drei-Punkte-Menü der Dokument-Topbar.

### Hinweise

- Eingaben in interaktiven Blöcken sind lokaler Zustand und werden nicht als Dokumentdaten gespeichert.

## [v1.1.12](https://github.com/gollenia/theophilus/releases/tag/v1.1.12) – 2026-12-15

### Hinzugefügt

- Neue Posteingangsnachrichten aktualisieren die Anzeige über WebSocket und spielen einen Benachrichtigungston ab. Die bestehende regelmäßige Abfrage dient als Rückfall bei Verbindungsproblemen.

### Behoben

- Mermaid-Diagramme in Markdown werden bei MCP-Dokumentvorschlägen als bearbeitbare Mermaid-Blöcke statt als Codeblöcke übernommen.

## [v1.1.11](https://github.com/gollenia/theophilus/releases/tag/v1.1.11) – 2026-12-15

### Hinzugefügt

- Ein Service Worker hält JavaScript und CSS des aktuellen Releases lokal vor. Aktualisierungen werden angeboten und berücksichtigen ungespeicherte Dokumentänderungen sowie laufende Audioaufnahmen.
- Der Dokumentenpfad kann über das Kontextmenü im Dokumentenbaum kopiert werden.

### Behoben

- Enter legt in Listen und Aufgaben einen neuen Eintrag an; leere Einträge können weiterhin mit Enter beendet werden.

### Hinweise

- Der Service Worker speichert zunächst Anwendungsdateien. Dokumente und Collections sind dadurch noch nicht vollständig offline verfügbar.

## [v1.1.10](https://github.com/gollenia/theophilus/releases/tag/v1.1.10) – 2026-12-13

### Geändert

- Die Collection-Kartenansicht verwendet MapLibre und bietet die fünf Kartenstile Street, Hiking, Winter, Summer und Cycling. Die bisherigen Kartenstile entfallen; bereits gespeicherte Auswahlen wechseln zu Street.
- Kartenmarker werden rot dargestellt. Kartenfläche, Stilauswahl und Marker stehen als wiederverwendbare Komponenten zur Verfügung.

## [v1.1.9](https://github.com/gollenia/theophilus/releases/tag/v1.1.9) – 2026-12-13

### Hinzugefügt

- Dokumente und Datenbankeinträge lassen sich über ein Plus im Dokumentenbaum anlegen. Markdown- und Textdateien können dort importiert werden, auch als Datenbankeinträge.
- Im Vortragsmodus stehen eine Uhr, eine Stoppuhr mit optionalem Countdown und ein Lesefortschrittsbalken zur Verfügung.
- Vorlagen lassen sich in den Dokumentinformationen auf ein bestehendes Dokument anwenden.

### Geändert

- Neue Dokumente werden ohne Anlegedialog und zunächst ohne Titel geöffnet. Titellose Einträge erscheinen im Dokumentenbaum dezent.
- Randnotizen können direkt am Block geschrieben werden; ihre Farben und Blockmarker stehen gemeinsam unter „Marginalien“ im Inspektor.
- Bibelstellen fassen die bisherigen Bibelblöcke zusammen und bieten im Inspektor die Darstellungen ohne Einbindung, als Popup oder direkt im Fließtext. Eingebettete Verse können zeilenweise angezeigt werden und erscheinen entsprechend im PDF.

### Behoben

- Beim Einfügen bestimmter Blöcke über das Slash-Menü bleibt kein zusätzlicher leerer Absatz oberhalb zurück.

### Hinweise

- Der frühere Blocktyp „Bibeltext“ wurde entfernt. Bestehende Bibelstellen behalten ihre Popup-Darstellung.
- Der Markdown-Import unterstützt noch keine eingebetteten Bilder oder HTML. Die nachträgliche Vorlagenwahl übernimmt den Dokumentinhalt; Icon, Beitragsbild und Layout bleiben erhalten.

## [v1.1.8](https://github.com/gollenia/theophilus/releases/tag/v1.1.8) – 2026-12-12

### Hinzugefügt

- Zuletzt gewählte Lucide-Icons erscheinen einschließlich ihrer Farbe unter der Suche und werden lokal im Browser gespeichert.
- Passkeys können in den Profileinstellungen umbenannt werden.

### Geändert

- Der Einstellungsdialog läuft direkt in der Anwendung und lädt seine Bereiche ohne iframe.
- Ein Cloud-Icon in der oberen Leiste zeigt den Speicher- und Verbindungsstatus des Dokuments; Probleme erscheinen als Benachrichtigung.
- Bibelstellen verwenden das Icon „Book Open“ und sind an der Textgrundlinie ausgerichtet.

## [v1.1.7](https://github.com/gollenia/theophilus/releases/tag/v1.1.7) – 2026-12-12

### Hinzugefügt

- Dokumente können über öffentliche Leselinks mit optionalem Passwort freigegeben und per E-Mail als Link oder PDF versendet werden.
- Blockverweise unterstützen verschiedene Darstellungen, darunter eine Link- und eine Akkordeonansicht.

### Geändert

- Bibelstellen zeigen links ein dezentes Buch-Icon statt einer gestrichelten Unterstreichung.
- Der Teilen-Dialog, aufklappbare Blöcke, die Icon-Auswahl und die Darstellung im Vortragsmodus wurden überarbeitet.
- PDF-Exporte berücksichtigen die Gestaltung von Blockverweisen und richten Randnotizen und Blockmarker einheitlicher aus.

### Deployment

- Die Datenbankmigration für öffentliche Dokumentfreigaben muss ausgeführt werden. Für den E-Mail-Versand muss die Warteschlange laufen.

## [v1.1.6](https://github.com/gollenia/theophilus/releases/tag/v1.1.6) – 2026-12-12

### Geändert

- Der PDF-Export verwendet mPDF statt Gotenberg und läuft in einer eigenen, ressourcenbegrenzten Warteschlange ohne externen Netzwerkzugriff. Bibeltexte, Musik, Blockmarker und Annotationen werden berücksichtigt.
- Literata ist die Serifenschrift für Dokumente und wird auch beim PDF-Export verwendet.
- Die Schriftgrößen der Oberfläche wurden angepasst; Liedtext und Akkorde im Musikblock verwenden die Grundschriftgröße.

### Bekannte Einschränkungen

- Mermaid-Diagramme und Formeln erscheinen im PDF als Quelltext, Diagramme teilweise als Datentabelle. Zeichnungen und einige weitere Spezialblöcke werden noch nicht vollständig dargestellt.

### Deployment

- Die aktualisierte Compose-Konfiguration richtet den neuen Dienst `pdf` ein und ersetzt `gotenberg`. Das Gotenberg-Passwort wird nicht mehr benötigt.

## [v1.1.5](https://github.com/gollenia/theophilus/releases/tag/v1.1.5) – 2026-12-12

### Geändert

- Adwaita Sans ist die neue Normalschrift für Oberfläche und Dokumente; die Schriftdateien werden lokal ausgeliefert.
- Die Schriftgröße der Navigation in der Seitenleiste ist etwas kleiner.

## [v1.1.4](https://github.com/gollenia/theophilus/releases/tag/v1.1.4) – 2026-12-12

### Hinzugefügt

- Dokumente können direkt als PDF exportiert werden. Der interne Gotenberg-Dienst erzeugt die Datei ohne öffentlichen Netzwerkzugriff.
- Änderungen an Dokumenten werden lokal zwischengespeichert; Hinweise informieren über Verbindungsprobleme und die Wiederherstellung lokaler Entwürfe.
- Blöcke können mit einem Icon und optionaler Farbe markiert werden. Die Marker erscheinen auch im Vortragsmodus und in der Druckansicht.
- SMTP-Versand mit Warteschlange, Testmail und einer wiederverwendbaren Mailvorlage ist in den Einstellungen verfügbar.

### Geändert

- Die Einstellungen befinden sich in einem großen Dialog mit seitlicher Navigation; die Benutzerverwaltung zeigt Benutzer in einer Tabelle.
- Passkeys können ohne zusätzliche Bestätigung hinzugefügt und entfernt werden.
- Die semantische Suche verarbeitet Textabschnitte in kleineren Batches und lädt das Modell bei gleichzeitigen Anfragen nur einmal pro Prozess.

### Deployment

- Für den PDF-Dienst muss `GOTENBERG_API_PASSWORD` in der Compose-Umgebung gesetzt werden. Die aktualisierte Compose-Konfiguration und die neuen Images müssen übernommen werden.

## [v1.1.3](https://github.com/gollenia/theophilus/releases/tag/v1.1.3) – 2026-12-11

### Hinzugefügt

- Die globale Suche bietet Filter für Workspaces, Titel, Unterseiten und Änderungsdatum sowie eine Dokumentvorschau mit Icon und Beitragsbild.
- Dokumente und Collection-Einträge zeigen ihr Icon als Favicon im Browser an.
- Die Medienverwaltung bietet eine Bildvorschau mit Navigation und eine umschaltbare Detailansicht.
- Der Dateimanager und die Dateiauswahl zeigen Symbole passend zum Dateityp.

### Geändert

- Die Bibelstellensuche findet auch einzelne Büchernamen; die Suchergebnisse lassen sich einfacher mit der Tastatur bedienen.
- Bilder lassen sich über ein Kontextmenü oder per Drag-and-drop in Ordner verschieben; der Upload befindet sich neben der Suche.
- Der Callout-Inspektor bündelt die Farbwahl unter „Design“; beim YouTube-Block ist die Einbettungsaktion direkt am Linkfeld angeordnet.
- Die Medienverwaltung und die Suche laden und verarbeiten Dokumentinformationen effizienter. Backend-Aktionen für das Speichern, den Inspektor und die Dashboard-Validierung sind klarer aufgeteilt.

## [v1.1.2](https://github.com/gollenia/theophilus/releases/tag/v1.1.2) – 2026-12-11

### Hinzugefügt

- Die Workspace-Übersicht zeigt die sechs zuletzt geöffneten Dokumente einschließlich Collection-Einträgen.
- Tabellenblöcke lassen sich im Inspektor aus CSV-Dateien befüllen.
- Profilbilder können in den persönlichen Einstellungen verwaltet werden.

### Geändert

- Das Benutzermenü sitzt dauerhaft am unteren Rand der Seitenleiste; die Systemeinstellungen sind für Administratoren separat erreichbar.
- Die Einstellungen und der CSV-Import für Tabellenblöcke sind im Inspektor in eigenen Panels angeordnet.

## [v1.1.1](https://github.com/gollenia/theophilus/releases/tag/v1.1.1) – 2026-12-10

### Hinzugefügt

- Ein einklappbarer Collection-Drawer ermöglicht die Navigation zwischen Einträgen und filtert ihre Titel direkt im Browser.
- Die globale Suche findet Bibelstellen über zugängliche Workspaces hinweg, einschließlich überlappender Versbereiche.
- Der MCP-Server liefert beim Lesen eines Dokuments auch Anmerkungen, Collection-Eigenschaften und zugängliche Relationen.
- Collection-Einträge lassen sich über ihr Kontextmenü zu den Favoriten hinzufügen.

### Geändert

- Neue Collection-Einträge werden ohne Vorlagenauswahl erstellt; eine Standardvorlage wird automatisch angewendet.
- Spaltenbreiten werden in der Tabellenansicht gespeichert und beim erneuten Öffnen wiederhergestellt.
- Das Kontextmenü für Collection-Einträge wurde übersichtlicher angeordnet; Properties lassen sich direkt über ihr Kontextmenü löschen.
- Escape setzt die Suche im Collection-Drawer zurück.

## [v1.1.0](https://github.com/gollenia/theophilus/releases/tag/v1.1.0) – 2026-12-10

### Hinzugefügt

- Die Landingpage läuft als eigener Container und kann unabhängig von der Anwendung bereitgestellt werden.
- Die Landingpage zeigt Testimonials sowie wechselnde satirische Upgrade-Hinweise und einen Countdown.
- Ein eigener Cookie-Einstellungsdialog ergänzt die satirischen Datenschutzhinweise.

### Geändert

- Die Adresse der Anwendung für die Landingpage ist konfigurierbar.
- Beim Akzeptieren aller Cookie-Einstellungen werden die aktivierten Schalter kurz angezeigt, bevor sich der Dialog schließt.

## [v1.0.24](https://github.com/gollenia/theophilus/releases/tag/v1.0.24) – 2026-12-10

### Behoben

- SVG-Icons ohne Namespace werden bei Dokumenten, Collections und Workspaces korrekt angezeigt; bereits hochgeladene Dateien müssen nicht ersetzt werden.
- Uploads von Workspace-Icons werden zuverlässig übertragen und Fehler im Dialog angezeigt.

## [v1.0.23](https://github.com/gollenia/theophilus/releases/tag/v1.0.23) – 2026-12-09

### Geändert

- Neues App-Icon für Browser und iPhone-Startbildschirm eingebunden.
- YouTube-Blöcke verwenden die gemeinsame Toolbar zum Bearbeiten, Kopieren und Öffnen des Links.
- Musikblöcke sind rahmenlos; Akkorde und Notenzeilen sind übersichtlicher gestaltet.

### Behoben

- Die Eingabe eines YouTube-Links behält den Fokus; Enter wird nicht mehr als neuer Absatz im Dokument verarbeitet.
- Das Blockmenü beim Plus-Button wird nicht mehr durch einen konkurrierenden Fokusaufruf geschlossen.

## [v1.0.22](https://github.com/gollenia/theophilus/releases/tag/v1.0.22) – 2026-12-09

### Hinzugefügt

- Öffentliche Landingpage für Theophilus ergänzt.
- Collection-Eigenschaften lassen sich anhand der Dokumentinhalte mit KI-Vorschlägen ergänzen.
- Textabsätze können über das Block- oder Dokumentmenü mit KI geglättet und gemeinsam rückgängig gemacht werden.
- Transkripte lassen sich unverändert, geglättet, zusammengefasst oder als Protokoll in Dokumentblöcke übernehmen.

### Geändert

- Der Audiorecorder lässt sich pausieren und fortsetzen. Transkripte erscheinen direkt unter dem Audioplayer und die Aktionen in der Block-Toolbar.
- Die KI-Funktionen verwenden den persönlichen OpenAI-Schlüssel. Die verwendeten Textmodelle lassen sich über die Compose-Konfiguration einstellen.

## [v1.0.21](https://github.com/gollenia/theophilus/releases/tag/v1.0.21) – 2026-12-09

### Hinzugefügt

- Audioblock mit Upload, Player und Mikrofonaufnahme ergänzt. Der Recorder bleibt beim Navigieren innerhalb der App sichtbar und aktiv.
- Aufnahmen lassen sich mit OpenAI im Hintergrund transkribieren; das Ergebnis bleibt im Audioblock. Lange Aufnahmen werden für die API in Abschnitte geteilt.
- Blockauswahl, Exit Break und Plate-Platzhalter für leere Blöcke im Editor ergänzt.
- Einheitliche, durchsuchbare Seitenauswahl für bestehende und hinzuzufügende Seiten eingeführt.

### Geändert

- Dokumentlinks verwenden zufällige öffentliche Kennungen; Blocklinks nutzen `#b=`.
- Interne Verweise navigieren ohne vollständigen Seitenreload und berücksichtigen ungespeicherte Dokumentänderungen.
- Excalidraw-Ladefehler werden angezeigt, ältere Build-Dateien bleiben bei neuen Builds erhalten und die Ränder von Zeichnungsblock und Inspektor sind heller.
- Der Transkriptionsdienst nutzt einen eigenen Queue-Worker; das Container-Image enthält FFmpeg für amd64 und arm64. Audio-Uploads sind bis 512 MB möglich.

### Betrieb

- Für die OpenAI-Transkription den persönlichen API-Schlüssel unter „Einstellungen → OpenAI“ hinterlegen und den neuen Compose-Dienst `transcription` starten. Die Datenbankmigrationen werden beim Compose-Deployment ausgeführt.

## [v1.0.20](https://github.com/gollenia/theophilus/releases/tag/v1.0.20) – 2026-12-08

### Hinzugefügt

- Collection-Einträge lassen sich in allen Ansichten über eine aufklappbare Titelsuche filtern; bestehende Filter bleiben kombinierbar.
- Neuer Property-Block zeigt den aktuellen Wert eines Collection-Eintrags im Dokument, im Vortragsmodus und in der Druckansicht. Property und Darstellung sind im Inspektor einstellbar.

### Geändert

- Collection-Einträge übernehmen beim Anlegen mit einer Vorlage nicht mehr deren Namen als Titel. Ein ausdrücklich angegebener Titel bleibt erhalten.
- Der Filterbutton in Collection-Ansichten zeigt ein platzsparendes Icon.

## [v1.0.19](https://github.com/gollenia/theophilus/releases/tag/v1.0.19) – 2026-12-08

### Hinzugefügt

- Dashboard-Widgets für Überschriften, Trennlinien und Abstandshalter ergänzt.
- Bilder werden bei Bedarf in passenden Größen gespeichert und für Vorschauen, Dokumente und Beitragsbilder ausgeliefert; Originale bleiben für Druck und Downloads erhalten.

### Geändert

- Google-Kalender und kommende Termine werden während der Sitzung zwischengespeichert und beim Seitenwechsel nicht unnötig neu geladen.
- Der Block „Unterseiten als Karten“ zeigt die Icons der Unterseiten und verwendet einen helleren Rand.

## [v1.0.18](https://github.com/gollenia/theophilus/releases/tag/v1.0.18) – 2026-12-08

### Behoben

- Die automatische Aktualisierung der Seitenleiste löst während der Dokumentbearbeitung keine unnötige Warnung über ungespeicherte Änderungen mehr aus. Der Schutz beim tatsächlichen Verlassen des Dokuments bleibt bestehen.

## [v1.0.17](https://github.com/gollenia/theophilus/releases/tag/v1.0.17) – 2026-12-08

### Geändert

- Kommende Termine in der Seitenleiste kompakt in einer Zeile mit passender Datums- oder Uhrzeitangabe dargestellt.
- In der Kalenderansicht zeigt die Seitenleiste die verfügbaren Kalender; standardmäßig werden alle Kalender gemeinsam angezeigt.

## [v1.0.16](https://github.com/gollenia/theophilus/releases/tag/v1.0.16) – 2026-12-08

### Hinzugefügt

- Dokumente und Collection-Einträge persönlich mit Google-Kalenderterminen verknüpfen, über den Termindialog öffnen und Verknüpfungen wieder entfernen.
- Kalenderansicht um eine gemeinsame Ansicht aller verbundenen Kalender ergänzt; Termine übernehmen die Farbe ihres jeweiligen Kalenders.
- Neue Termine direkt durch Klick auf einen Kalendertag oder eine Uhrzeit erstellen; Datum und gegebenenfalls Uhrzeit werden vorbelegt.

### Geändert

- In der Seitenleiste werden unter „Termine“ die nächsten fünf Termine aus allen verbundenen Kalendern angezeigt.
- Kalenderauswahl und Termindialog übersichtlicher gestaltet; wiederholte Kalenderbeschriftung entfernt.

## [v1.0.15](https://github.com/gollenia/theophilus/releases/tag/v1.0.15) – 2026-12-08

### Hinzugefügt

- Posteingang für Dokument- und Workspace-Freigaben sowie über MCP erstellte oder geänderte Dokumente, die vor der Übernahme bestätigt werden können.
- Google-Kalender anbinden, Kalender und Termine anzeigen und Termine direkt in Theophilus erstellen.
- Persönliche Filter für Tabellen- und Kartenansichten sowie automatisch berechnete Collection-Eigenschaften für Erstellungsdatum, letzte Änderung, Wortzahl und Lesezeit ergänzt.
- Dokumentlayout um die Schriftvarianten Normal, Serif und Mono erweitert; Titelbild und verschiebbarer Bildfokus sind im Inspektor einstellbar.
- Inline-Formatierungen für hoch- und tiefgestellten Text, Code, Tastatureingaben und farbige Tags ergänzt.
- Musikblock um ChordPro-Import, Syntaxhervorhebung, Akkorddiagramme und einen großen Editor erweitert.

### Geändert

- Bibel-API auf die neue Version umgestellt und Darstellung hebräischer und griechischer Texte mit passenden Schriften und Größen verbessert.
- Einheitliche Bearbeitungswerkzeugleiste für Code-, Mermaid-, Bibel- und Musikblöcke eingeführt; Markdown-Hinweise und Platzhalter im Editor ergänzt.
- Geteilte Dokumente sind auch ohne geöffneten Workspace erreichbar und können über ihr Kontextmenü übernommen oder entfernt werden.
- Workspace-Übersicht, Dokumentfreigaben, Beitragsbilder und Druck- und Präsentationsansicht überarbeitet.

## [v1.0.14](https://github.com/gollenia/theophilus/releases/tag/v1.0.14) – 2026-12-07

### Hinzugefügt

- Dokumente und Workspaces mit anderen Nutzern teilen, Schreibzugriff verwalten und Freigaben in der Seitenleiste unter „Geteilt“ öffnen.
- Dateimanager mit Ordnern, Sortierung, Kontextmenü und Downloads sowie einen Block für Dateianhänge ergänzt.
- Editorblöcke für direkt eingefügten Bibeltext, Mermaid-Diagramme und Diagramme mit manuellen oder Collection-Daten ergänzt.
- Collection-Eigenschaften für Status, historische Daten, URLs, Zeitdauer, Personen und Sternebewertungen eingeführt.
- Gantt-Ansicht mit konfigurierbarem Zeitraum, manuellen Grenzen und großen historischen Zeitskalen erweitert.
- Bedingte Zählungen für Diagramme und zusätzliche Filtermöglichkeiten für Dashboard-Widgets ergänzt.

### Geändert

- Workspace-Farben und eine wiederverwendbare Farbauswahl mit Tailwind-Farben für Eigenschaften und Widgets eingeführt.
- Collection-Tabellen, Property-Auswahl und Kontextmenüs sowie die Bearbeitung von Status- und Auswahloptionen überarbeitet.
- Darstellung und Bearbeitung von Widgets, Dokumentblöcken und Diagrammen verbessert; Druckansicht für Diagramme korrigiert.
- Dokumentfreigaben auf die jeweils berechtigten Inhalte beschränkt und die Seitenleiste für Nutzer ohne Workspace angepasst.

## [v1.0.13](https://github.com/gollenia/theophilus/releases/tag/v1.0.13) – 2026-12-06

### Hinzugefügt

- Persönliche Dokumentfavoriten mit eigener Seitenleisten-Section und Aktionen im Kontextmenü.
- Aufklappbare Bereiche in Seitenleiste und Dokumentinspektor sowie ein Inhaltsverzeichnis mit Navigation zu Überschriften.
- Dokumentinformationen mit Erstellungs- und Änderungsdatum, Wortzahl und geschätzter Lesezeit.
- Farbiger Textmarker mit stiftähnlichem Effekt und angepassten Farben für Light und Dark Mode.

### Geändert

- Dokumentinspektor in Komponenten aufgeteilt; Kurzfassungen werden beim Verlassen des Eingabefelds gespeichert.
- Annotationen mit neuer Farbpalette, farbiger Randlinie und lokal eingebundener Excalifont-Schrift dargestellt.
- Textfarben an das aktive Theme angepasst, Callout-Farben und Listenabstände überarbeitet.
- Dark Mode folgt beim Start dem System; ein manueller Wechsel bleibt bis zum Neuladen oder zur nächsten Systemänderung erhalten.
- Vortragsmodus in die Titelleiste verschoben und bei Änderungen am Dokument aktualisiert.
- Diagrammkomponenten von der Biome-Prüfung ausgenommen.

## [v1.0.12](https://github.com/gollenia/theophilus/releases/tag/v1.0.12) – 2026-12-06

- Seitenleiste unabhängig vom Dokument scrollbar gemacht.
- Release-Images für AMD64 und ARM64 auf nativen Runnern bauen lassen.

## [v1.0.11](https://github.com/gollenia/theophilus/releases/tag/v1.0.11) – 2026-12-06

- Echtzeitaktualisierungen für Dokumente und Collections mit Laravel Reverb und Echo ergänzt.
- Fußnotenblöcke sowie Block- und Seitenverweise mit optionaler Modalansicht hinzugefügt.
- Blockaktionen, Suche und Bearbeitung von Collection-Einträgen verbessert.

## [v1.0.10](https://github.com/gollenia/theophilus/releases/tag/v1.0.10) – 2026-12-05

### Hinzugefügt

- Gestaltbare Workspace-Dashboards mit verschiebbaren und größenveränderbaren Widgets für Text, Dokumente, Seitenlisten, Collection-Tabellen und Diagramme.
- Diagramme mit Datenreihen, Aggregationen, Filtern und Vorschau; ergänzt um ein Gauge mit einstellbarem Maximalwert.
- Persönliche Liste zuletzt verwendeter Seiten und eine Liste neuester Seiten.
- Zusammenfassungen für Dokumente sowie ein Editorblock, der Unterseiten als Karten darstellt.
- Manuelle Sortierung von Artikeln im Seitenbaum per Drag-and-drop mit Ablagemarkierung.

### Geändert

- Dashboard-Komponenten und Widgets in einen eigenen Komponentenordner ausgelagert.
- Diagrammdarstellungen auf das importierte TanStack-basierte Chart-Kit umgestellt; das Kreisdiagramm zeigt einen Ring mit interaktiver Legende.
- Einrückung der Workspaces in der Seitenleiste angepasst und das Formular für neue Seiten nach erfolgreicher Erstellung zurückgesetzt.

## [v1.0.9](https://github.com/gollenia/theophilus/releases/tag/v1.0.9) – 2026-12-05

- Dokumentnavigation und Seitenbaum verbessert, einschließlich Verschieben und Anlegen von Seiten.
- Markdown-Verarbeitung für über MCP erstellte und bearbeitete Dokumente ergänzt.
- Suche, Editor und zugehörige Tests verbessert.

## [v1.0.8](https://github.com/gollenia/theophilus/releases/tag/v1.0.8) – 2026-12-04

- Erstellen und Bearbeiten von Dokumenten über MCP ergänzt; MCP-Berechtigungen pro Workspace konfigurierbar gemacht.
- Workspace-Beschreibungen und weitere Bedienelemente für Workspaces ergänzt.
- Collection-Tabelle, Property-Verwaltung und Icon-Auswahl verbessert.

## [v1.0.7](https://github.com/gollenia/theophilus/releases/tag/v1.0.7) – 2026-12-04

- Collections und ihre Inhalte über MCP zugänglich gemacht.
- Standardvorlagen für Collection-Einträge ergänzt und die Bearbeitung von Tabelleneinträgen verbessert.
- Kartenansicht und Navigation für Collection-Einträge überarbeitet.

## [v1.0.6](https://github.com/gollenia/theophilus/releases/tag/v1.0.6) – 2026-12-04

- MCP-Dokumentantwort für die Verwendung mit ChatGPT korrigiert.

## [v1.0.5](https://github.com/gollenia/theophilus/releases/tag/v1.0.5) – 2026-12-04

- MCP-Server mit OAuth-geschütztem Zugriff auf Workspaces und Dokumente hinzugefügt.
- Architektur und Konfiguration des Bibeldienstes korrigiert; Passport-Schlüsselverwaltung ergänzt.

## [v1.0.4](https://github.com/gollenia/theophilus/releases/tag/v1.0.4) – 2026-12-04

- Token-geschützte Ersteinrichtung und Benutzerverwaltung hinzugefügt.
- Aktive Benutzerkonten und administrative Berechtigungen eingeführt.

## [v1.0.3](https://github.com/gollenia/theophilus/releases/tag/v1.0.3) – 2026-12-04

- Deployments verwenden standardmäßig die aktuellen Release-Images.

## [v1.0.2](https://github.com/gollenia/theophilus/releases/tag/v1.0.2) – 2026-12-04

- Container-Images für ARM64 ergänzt.

## [v1.0.1](https://github.com/gollenia/theophilus/releases/tag/v1.0.1) – 2026-12-04

- Frontend-Prüfungen in der CI wiederhergestellt.

## [v1.0.0](https://github.com/gollenia/theophilus/releases/tag/v1.0.0) – 2026-12-04

- Erste getaggte Version.
