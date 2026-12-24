import { useTranslation } from 'react-i18next';
import type { DashboardTable } from '../../DashboardWidgetContent';
import { ChartChoice } from './ChartChoice';
import { ChartFilterEditor } from './ChartFilterEditor';
import { ChartSettingsEditor } from './ChartSettingsEditor';
import { type ChartSettings, defaultChartSettings } from './chartData';
import { prepareChart } from './chartDraft';

export function CollectionChartEditor({
    collections,
    collectionId,
    table,
    settings,
    disabled,
    loadError,
    onChange,
}: {
    collections: { id: number; name: string; workspace?: { name: string } }[];
    collectionId: number | null;
    table?: DashboardTable | null;
    settings: ChartSettings;
    disabled?: boolean;
    loadError?: boolean;
    onChange: (collectionId: number, settings: ChartSettings) => void;
}) {
    const { t } = useTranslation('dashboard');
    const { t: editor } = useTranslation('editor');
    const error = table && prepareChart(settings, table.properties).error;
    const available = collections.some((item) => item.id === collectionId);
    function update(next: ChartSettings) {
        if (!disabled && collectionId !== null) onChange(collectionId, next);
    }

    return (
        <div className="@container grid min-w-0 grid-cols-1 gap-3">
            <ChartChoice
                label={editor('collection')}
                placeholder={editor('selectCollection')}
                disabled={disabled}
                options={collections.map((item) => ({
                    value: String(item.id),
                    label: item.workspace ? `${item.workspace.name} · ${item.name}` : item.name,
                }))}
                value={available ? String(collectionId) : null}
                onChange={(value) => {
                    if (Number(value) !== collectionId) {
                        onChange(Number(value), { ...defaultChartSettings, chart_type: settings.chart_type });
                    }
                }}
            />
            {loadError ? (
                <p role="alert" className="text-sm text-destructive">
                    {editor('couldNotLoadCollectionData')}
                </p>
            ) : !table && collectionId !== null ? (
                <p role="status" className="text-sm text-muted-foreground">
                    {available ? t('loadingData') : t('collectionMissing')}
                </p>
            ) : null}
            {table && (
                <fieldset disabled={disabled} className="grid min-w-0 grid-cols-1 gap-3">
                    <ChartFilterEditor
                        properties={table.properties}
                        filters={settings.filters ?? []}
                        onChange={(filters) => update({ ...settings, filters })}
                    />
                    <ChartSettingsEditor
                        entries={table.entries}
                        properties={table.properties}
                        settings={settings}
                        onChange={update}
                    />
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {t(error)}
                        </p>
                    )}
                </fieldset>
            )}
        </div>
    );
}
