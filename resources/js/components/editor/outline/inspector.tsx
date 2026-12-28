import { ListTree, Paintbrush, Palette } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorPicker } from '@/components/ui/color-picker';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { SourceInspectorProps } from '../source-registry';
import { choices, levelColor, type Options, parseOutline, type Setting, settings } from './model';

export default function OutlineInspector({ source, canEdit, onChange }: SourceInspectorProps) {
    const { t } = useTranslation('editor');
    const id = useId();
    const { editor, element } = source;
    const options = settings(element.outline);
    const levels = [...new Set(parseOutline(element.source).map((entry) => entry.level))].sort((a, b) => a - b);
    const tree = options.layout === 'tree' || options.layout === 'diagram';
    function update(change: Partial<Options>) {
        if (!canEdit) return;
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id, type: 'outline' } })?.[1]
                : undefined);
        if (!path) return;
        const node = editor.api.node<TElement>(path)?.[0];
        if (node?.type !== 'outline' || node.id !== element.id) return;
        editor.tf.setNodes({ outline: { ...settings(node.outline), ...change } }, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ editor, element: updated[0] });
    }
    function select(key: Setting) {
        const items = Object.fromEntries(choices[key].map((value) => [value, t(`outlineSettings.${value}`)]));
        return (
            <Field className="gap-1">
                <FieldLabel htmlFor={id + key}>{t(`outlineSettings.${key}`)}</FieldLabel>
                <Select
                    items={items}
                    value={options[key]}
                    disabled={!canEdit}
                    onValueChange={(value) => {
                        if (value) update({ [key]: value });
                    }}
                >
                    <SelectTrigger id={id + key} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(items).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                                {label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </Field>
        );
    }
    return (
        <>
            <InspectorSection title={t('outlineBlock')} icon={<ListTree />}>
                <div className="grid gap-3">
                    {select('layout')}
                    {select('position')}
                    {tree && select('grouping')}
                    {options.layout === 'diagram' && select('direction')}
                </div>
            </InspectorSection>
            <InspectorSection title={t('outlineSettings.design')} icon={<Paintbrush />}>
                <div className="grid gap-3">
                    {select('spacing')}
                    {options.layout !== 'diagram' && select('indentation')}
                    {select('weight')}
                    {tree && (
                        <div className="flex items-center justify-between gap-2 text-sm">
                            <label htmlFor={id}>{t('outlineSettings.lines')}</label>
                            <Switch
                                id={id}
                                disabled={!canEdit}
                                checked={options.lines}
                                onCheckedChange={(lines) => update({ lines })}
                            />
                        </div>
                    )}
                </div>
            </InspectorSection>
            {levels.length > 0 && (
                <InspectorSection title={t('outlineSettings.colors')} icon={<Palette />}>
                    <fieldset disabled={!canEdit} className="grid gap-2">
                        {levels.map((level) => {
                            const label = t('outlineLevel', { level });
                            return (
                                <div key={level} className="flex items-center justify-between text-sm">
                                    {label}
                                    <ColorPicker
                                        label={label}
                                        value={levelColor(options, level)}
                                        onChange={(value) => {
                                            const colors = { ...options.colors };
                                            if (value) colors[level] = value;
                                            else delete colors[level];
                                            update({ colors });
                                        }}
                                    />
                                </div>
                            );
                        })}
                    </fieldset>
                </InspectorSection>
            )}
        </>
    );
}
