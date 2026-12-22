# UI-Komponenten

- Prüfe vor jeder UI-Änderung zuerst die vorhandenen Komponenten in `resources/js/components/ui`, `resources/js/components/reui` und im jeweiligen Fachbereich. Sieh dir an, wie vergleichbare Ansichten sie verwenden.
- Verwende grundsätzlich die bestehenden Komponenten. Erweitere sie bei Bedarf um wiederverwendbare Varianten oder kombiniere sie, bevor du neue Komponenten anlegst.
- Fehlt ein passender Baustein, prüfe zuerst ReUI und ergänze die passende Komponente über die konfigurierte `@reui`-Registry. Passe sie an die Projektkonventionen an. Überschreibe dabei keine lokalen Anpassungen.
- Entwickle eigene UI-Bausteine nur, wenn vorhandene Komponenten und ReUI die Anforderung nicht abdecken. Vermeide parallele Implementierungen, insbesondere bei Buttons, Filtern, Auswahlfeldern und Bestätigungsdialogen.
- Verwende die gemeinsame Workspace-Auswahl mit Icons, vollständig abgerundete Tags und dezente Trennlinien. Prüfe helle und dunkle Darstellung, Tastaturbedienung und schmale Inhaltsbereiche bei geöffneten Seitenleisten.

## Internationalisierung

- Neue sichtbare Texte einschließlich Tooltips, Fehlermeldungen, Toasts und ARIA-Beschriftungen immer auf Deutsch und Englisch anlegen. Verwende Laravel-Übersetzungen in `lang/` und typisierte `react-i18next`-Namespaces in `resources/js/locales/`. Registriere neue Namespaces in `resources/js/i18n/resources.ts`.
- Verwende `useFormatters()` für regionale Formate. Behalte technische Schlüssel und Nutzerinhalte unverändert. Hintergrundarbeit für einen Benutzer läuft im `LocalizationContext`, bei mehreren Empfängern pro Person getrennt.
- Steuere die Programmlogik über typisierte Zustände, Fehlercodes und strukturierte Daten. Werte dafür niemals den Wortlaut von Meldungen oder übersetzten Beschriftungen aus. Übersetze Meldungen erst bei der Ausgabe.
- Prüfe mit `npm run i18n:check` und `npm run i18n:lint`. Die Baseline in `scripts/i18n/baseline.json` darf nur schrumpfen. Entferne erledigte Einträge oder reduziere deren Anzahl. Für einen unveränderlichen Eigennamen ist in der direkt vorhergehenden Zeile ein Kommentar `// i18n-ignore-next-line: Begründung` (in JSX als Blockkommentar) möglich.
