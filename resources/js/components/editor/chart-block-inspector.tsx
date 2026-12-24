import { ChartColumn as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartFilterEditor } from '@/components/dashboard/widgets/chart/ChartFilterEditor';
import { ChartSettingsEditor } from '@/components/dashboard/widgets/chart/ChartSettingsEditor';
import { type ChartSettings, defaultChartSettings } from '@/components/dashboard/widgets/chart/chartData';
import { getChartSettings, getManualChartData, type ManualChartData } from '@/components/editor/chart-block-data';
import { useChartCollection } from '@/components/editor/chart-collection';
import { ChartDataDialog } from '@/components/editor/chart-data-dialog';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { index } from '@/routes/chart-data';

export function ChartBlockInspector({
    chart,
    workspace,
    canEdit,
    onChange,
}: {
    chart: SelectedTable;
    workspace: { slug: string };
    canEdit: boolean;
    onChange: (chart: SelectedTable | null) => void;
}) {
    const { t: tDashboard } = useTranslation('dashboard');
    const { t: tEditor } = useTranslation('editor');
    const chartTypes = {
        bar: tEditor('bars'),
        line: tEditor('lines'),
        area: tEditor('areas'),
        pie: tEditor('pie'),
        gauge: tEditor('gauge'),
    };

    const { editor, element } = chart;
    const legendId = useId();
    const gridId = useId();
    const gaugeId = useId();
    const source = element.source === 'collection' ? 'collection' : 'manual';
    const collectionId = typeof element.collectionId === 'number' ? element.collectionId : null;
    const settings = getChartSettings(element.settings);
    const manual = getManualChartData(element.manualData, tDashboard);
    const [editing, setEditing] = useState(false);
    const [collections, setCollections] = useState<{ id: number; name: string }[]>([]);
    const [loadError, setLoadError] = useState(false);
    const collection = useChartCollection(workspace.slug, source === 'collection' ? collectionId : null);
    useEffect(() => {
        if (source !== 'collection') return;
        const controller = new AbortController();
        fetch(index.url({ workspace: workspace.slug }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((items) => {
                setCollections(items);
                setLoadError(false);
            })
            .catch(() => {
                if (!controller.signal.aborted) setLoadError(true);
            });
        return () => controller.abort();
    }, [workspace.slug, source]);
    function update(properties: Record<string, unknown>) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        editor.tf.setNodes(properties, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    function setSettings(next: ChartSettings) {
        update({ settings: next });
    }
    return (
        <InspectorSection title={tEditor('chart')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                <div className="space-y-1">
                    <span className="text-xs font-medium">{tEditor('dataSource')}</span>
                    <Select
                        items={{ manual: tEditor('customData'), collection: tEditor('collection') }}
                        value={source}
                        disabled={!canEdit}
                        onValueChange={(value) => {
                            if (value) update({ source: value });
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label={tEditor('dataSource')}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="manual">{tEditor('customData')}</SelectItem>
                            <SelectItem value="collection">{tEditor('collection')}</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                {source === 'manual' ? (
                    <>
                        <Button type="button" variant="outline" disabled={!canEdit} onClick={() => setEditing(true)}>
                            {tEditor('editData')}
                        </Button>
                        <div className="space-y-1">
                            <span className="text-xs font-medium">{tEditor('chartType')}</span>
                            <Select
                                items={chartTypes}
                                value={settings.chart_type}
                                disabled={!canEdit}
                                onValueChange={(value) => {
                                    if (value && value in chartTypes)
                                        setSettings({ ...settings, chart_type: value as ChartSettings['chart_type'] });
                                }}
                            >
                                <SelectTrigger aria-label={tEditor('chartType')} className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.entries(chartTypes).map(([value, label]) => (
                                        <SelectItem key={value} value={value}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        {settings.chart_type === 'bar' && (
                            <div className="space-y-1">
                                <span className="text-xs font-medium">{tEditor('alignment')}</span>
                                <Select
                                    items={{ vertical: tEditor('vertical'), horizontal: tEditor('horizontal') }}
                                    value={settings.orientation}
                                    disabled={!canEdit}
                                    onValueChange={(value) => {
                                        if (value === 'vertical' || value === 'horizontal')
                                            setSettings({ ...settings, orientation: value });
                                    }}
                                >
                                    <SelectTrigger aria-label={tEditor('alignment')} className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="vertical">{tEditor('vertical')}</SelectItem>
                                        <SelectItem value="horizontal">{tEditor('horizontal')}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                        {settings.chart_type === 'gauge' && (
                            <label htmlFor={gaugeId} className="block text-sm">
                                {tEditor('maximumValue')}
                                <Input
                                    id={gaugeId}
                                    type="number"
                                    min="0.000001"
                                    disabled={!canEdit}
                                    value={settings.gauge_max ?? 100}
                                    onChange={(event) => {
                                        const max = Number(event.target.value);
                                        if (max > 0) setSettings({ ...settings, gauge_max: max });
                                    }}
                                />
                            </label>
                        )}
                        <label htmlFor={legendId} className="flex items-center gap-2 text-sm">
                            <Checkbox
                                id={legendId}
                                checked={settings.show_legend}
                                disabled={!canEdit}
                                onCheckedChange={(checked) =>
                                    setSettings({ ...settings, show_legend: checked === true })
                                }
                            />
                            {tEditor('showLegend')}
                        </label>
                        {!['pie', 'gauge'].includes(settings.chart_type) && (
                            <label htmlFor={gridId} className="flex items-center gap-2 text-sm">
                                <Checkbox
                                    id={gridId}
                                    checked={settings.show_grid}
                                    disabled={!canEdit}
                                    onCheckedChange={(checked) =>
                                        setSettings({ ...settings, show_grid: checked === true })
                                    }
                                />
                                {tEditor('showGrid')}
                            </label>
                        )}
                        {editing && (
                            <ChartDataDialog
                                initial={manual}
                                onClose={() => setEditing(false)}
                                onSave={(data: ManualChartData) => {
                                    update({ manualData: data });
                                    setEditing(false);
                                }}
                            />
                        )}
                    </>
                ) : (
                    <>
                        <div className="space-y-1">
                            <span className="text-xs font-medium">{tEditor('collection')}</span>
                            <Select
                                items={Object.fromEntries(collections.map((item) => [String(item.id), item.name]))}
                                value={collectionId === null ? null : String(collectionId)}
                                disabled={!canEdit}
                                onValueChange={(value) => {
                                    if (value)
                                        update({
                                            collectionId: Number(value),
                                            settings: { ...defaultChartSettings, chart_type: settings.chart_type },
                                        });
                                }}
                            >
                                <SelectTrigger aria-label={tEditor('collection')} className="w-full">
                                    <SelectValue placeholder={tEditor('selectCollection')} />
                                </SelectTrigger>
                                <SelectContent>
                                    {collections.map((item) => (
                                        <SelectItem key={item.id} value={String(item.id)}>
                                            {item.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        {(loadError || collection.error) && (
                            <p role="alert" className="text-sm text-destructive">
                                {tEditor('couldNotLoadCollectionData')}
                            </p>
                        )}
                        {collection.data && (
                            <div aria-disabled={!canEdit}>
                                <ChartFilterEditor
                                    properties={collection.data.properties}
                                    filters={settings.filters ?? []}
                                    onChange={(filters) => {
                                        if (canEdit) setSettings({ ...settings, filters });
                                    }}
                                />
                                <ChartSettingsEditor
                                    entries={collection.data.entries}
                                    properties={collection.data.properties}
                                    settings={settings}
                                    onChange={(next) => {
                                        if (canEdit) setSettings(next);
                                    }}
                                />
                            </div>
                        )}
                    </>
                )}
            </div>
        </InspectorSection>
    );
}
