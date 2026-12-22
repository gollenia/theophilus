import { router } from '@inertiajs/react';
import { Database } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { ChartFilterEditor } from './ChartFilterEditor';
import { ChartSettingsEditor } from './ChartSettingsEditor';
import { type ChartSettings, chartData, defaultChartSettings } from './chartData';
import { pieSettingsError, pieSettingsForSave, validChartFilters } from './chartPieData';
import { DashboardChart } from './DashboardChart';

type Collection = { id: number; name: string; properties: CollectionProperty[]; workspace?: { name: string } };
type Table = { properties: CollectionProperty[]; entries: CollectionEntry[] };

export function ChartDialog({
    initialCollectionId,
    initialSettings,
    collections,
    tables,
    onSave,
}: {
    initialCollectionId: number;
    initialSettings: ChartSettings;
    collections: Collection[];
    tables: Record<string, Table>;
    onSave: (collectionId: number, settings: ChartSettings) => void;
}) {
    const formats = usePropertyFormatters();
    const [open, setOpen] = useState(false);
    const [collectionId, setCollectionId] = useState(initialCollectionId);
    const [settings, setSettings] = useState(initialSettings);
    const [previewError, setPreviewError] = useState(false);
    const table = tables[String(collectionId)];
    useEffect(() => {
        if (!open || table || previewError) return;
        router.reload({
            only: ['dashboardTables'],
            data: { dashboard_preview: collectionId },
            preserveUrl: true,
            onSuccess: (page) => {
                const loaded = page.props.dashboardTables as Record<string, Table> | undefined;
                if (!loaded?.[String(collectionId)]) setPreviewError(true);
            },
            onError: () => setPreviewError(true),
            onNetworkError: () => {
                setPreviewError(true);
                return false;
            },
        });
    }, [open, table, collectionId, previewError]);
    const properties =
        table?.properties ?? collections.find((collection) => collection.id === collectionId)?.properties ?? [];
    const pie = settings.pie ? pieSettingsForSave(settings.pie, properties, settings.chart_type === 'pie') : undefined;
    const filterGroups = [
        settings.filters ?? [],
        ...settings.series.map((series) => series.filters ?? []),
        ...(pie?.slices.map((slice) => slice.filters) ?? []),
    ];
    const pieError = pie && settings.chart_type === 'pie' ? pieSettingsError(pie, properties) : null;
    const invalidFilters = filterGroups.some((filters) => !validChartFilters(filters, properties));
    return (
        <>
            <Button
                variant="outline"
                onClick={() => {
                    setCollectionId(initialCollectionId);
                    setSettings(structuredClone(initialSettings));
                    setPreviewError(false);
                    setOpen(true);
                }}
            >
                Diagramm konfigurieren
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                    <DialogHeader>
                        <DialogTitle>Diagramm konfigurieren</DialogTitle>
                        <DialogDescription>
                            Wähle die Daten und sieh die Änderungen direkt in der Vorschau.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col gap-6">
                            <div className="flex flex-col gap-2 border-b pb-5">
                                <span className="text-sm font-medium text-muted-foreground">Datenquelle</span>
                                <Select
                                    value={String(collectionId)}
                                    items={Object.fromEntries(
                                        collections.map((item) => [
                                            String(item.id),
                                            item.workspace ? `${item.workspace.name} · ${item.name}` : item.name,
                                        ]),
                                    )}
                                    onValueChange={(value) => {
                                        if (value) {
                                            setCollectionId(Number(value));
                                            setPreviewError(false);
                                            setSettings(structuredClone(defaultChartSettings));
                                        }
                                    }}
                                >
                                    <SelectTrigger className="w-full" aria-label="Datenquelle auswählen">
                                        <Database aria-hidden="true" className="size-4 shrink-0" />
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {collections.map((item) => (
                                            <SelectItem key={item.id} value={String(item.id)}>
                                                {item.workspace ? `${item.workspace.name} · ${item.name}` : item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <ChartSettingsEditor settings={settings} properties={properties} onChange={setSettings} />
                            <ChartFilterEditor
                                properties={properties}
                                filters={settings.filters ?? []}
                                onChange={(filters) => setSettings({ ...settings, filters })}
                            />
                            {invalidFilters && (
                                <p className="text-sm text-destructive">
                                    Bitte alle Filter vollständig und gültig ausfüllen oder entfernen.
                                </p>
                            )}
                            {pieError && <p className="text-sm text-destructive">{pieError}</p>}
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-sm font-medium">Vorschau</h3>
                            <div className="flex h-80 rounded-md border p-4">
                                {previewError ? (
                                    <div className="space-y-2">
                                        <p className="text-sm text-destructive">
                                            Die Vorschau konnte nicht geladen werden.
                                        </p>
                                        <Button variant="outline" size="sm" onClick={() => setPreviewError(false)}>
                                            Erneut versuchen
                                        </Button>
                                    </div>
                                ) : !table ? (
                                    <p className="text-sm text-muted-foreground">Sammlungsdaten werden geladen …</p>
                                ) : invalidFilters || pieError ? (
                                    <p className="text-sm text-muted-foreground">
                                        Bitte zuerst die Einstellungen vervollständigen.
                                    </p>
                                ) : (
                                    <DashboardChart
                                        settings={settings}
                                        data={chartData(table.entries, table.properties, settings, formats)}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>
                            Abbrechen
                        </Button>
                        <Button
                            disabled={
                                invalidFilters ||
                                Boolean(pieError) ||
                                !table ||
                                (settings.chart_type === 'gauge' &&
                                    (!Number.isFinite(settings.gauge_max ?? 100) ||
                                        (settings.gauge_max ?? 100) <= 0 ||
                                        (settings.gauge_max ?? 100) > 1000000000)) ||
                                (settings.limit !== null &&
                                    (!Number.isInteger(settings.limit) || settings.limit < 1 || settings.limit > 100))
                            }
                            onClick={() => {
                                onSave(collectionId, { ...settings, ...(pie ? { pie } : {}) });
                                setOpen(false);
                            }}
                        >
                            Übernehmen
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
