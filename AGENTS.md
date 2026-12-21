# UI-Komponenten

- Prüfe vor jeder UI-Änderung zuerst die vorhandenen Komponenten in `resources/js/components/ui`, `resources/js/components/reui` und im jeweiligen Fachbereich. Sieh dir an, wie vergleichbare Ansichten sie verwenden.
- Verwende grundsätzlich die bestehenden Komponenten. Erweitere sie bei Bedarf um wiederverwendbare Varianten oder kombiniere sie, bevor du neue Komponenten anlegst.
- Fehlt ein passender Baustein, prüfe zuerst ReUI und ergänze die passende Komponente über die konfigurierte `@reui`-Registry. Passe sie an die Projektkonventionen an. Überschreibe dabei keine lokalen Anpassungen.
- Entwickle eigene UI-Bausteine nur, wenn vorhandene Komponenten und ReUI die Anforderung nicht abdecken. Vermeide parallele Implementierungen, insbesondere bei Buttons, Filtern, Auswahlfeldern und Bestätigungsdialogen.
- Verwende die gemeinsame Workspace-Auswahl mit Icons, vollständig abgerundete Tags und dezente Trennlinien. Prüfe helle und dunkle Darstellung, Tastaturbedienung und schmale Inhaltsbereiche bei geöffneten Seitenleisten.
