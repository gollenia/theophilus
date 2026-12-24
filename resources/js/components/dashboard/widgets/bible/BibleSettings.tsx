import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { BibleForm } from '@/components/bible/BibleForm';
import { useBibleTranslations } from '@/components/editor/bible-translations';
import { Switch } from '@/components/ui/switch';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import type { Widget } from '../../dashboardTypes';

export function BibleSettings({
    widget,
    change,
}: {
    widget: Widget;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const id = useId();

    const translations = useBibleTranslations();
    const settings = widget.bible;
    const daily = settings?.mode === 'daily';
    const reference = settings?.reference;
    const translation = settings?.translation ?? reference?.translation ?? 'sch_esword';
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <label htmlFor={id} className="text-sm font-medium">
                    {tDash('daily')}
                </label>
                <Switch
                    id={id}
                    checked={daily}
                    onCheckedChange={(checked) =>
                        change(widget.id, { bible: { ...settings, translation, mode: checked ? 'daily' : 'fixed' } })
                    }
                />
            </div>
            {daily ? (
                <div className="space-y-2">
                    <p className="text-sm font-medium">{tDash('translation')}</p>
                    <WidgetSelect
                        label={tDash('translation')}
                        value={translation}
                        options={translations.map((item) => ({ label: item.name, value: item.translation }))}
                        onChange={(value) =>
                            change(widget.id, { bible: { ...settings, mode: 'daily', translation: value } })
                        }
                    />
                    <p className="text-xs text-muted-foreground">{tDash('dailyHint')}</p>
                    <div className="flex items-center justify-between gap-3">
                        <label htmlFor={`${id}-original`} className="text-sm font-medium">
                            {tDash('showOriginal')}
                        </label>
                        <Switch
                            id={`${id}-original`}
                            checked={settings?.show_original ?? false}
                            onCheckedChange={(checked) =>
                                change(widget.id, {
                                    bible: { ...settings, mode: 'daily', translation, show_original: checked },
                                })
                            }
                        />
                    </div>
                    <p className="text-xs text-muted-foreground">{tDash('languages')}</p>
                </div>
            ) : (
                <BibleForm
                    initial={reference ?? null}
                    defaultTranslation={translation}
                    onSelect={(next) =>
                        change(widget.id, {
                            bible: { ...settings, mode: 'fixed', translation: next.translation, reference: next },
                        })
                    }
                />
            )}
        </div>
    );
}
