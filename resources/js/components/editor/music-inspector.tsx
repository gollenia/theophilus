import { Music } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { musicKeys } from './music-keys';
import type { SelectedTable } from './table-inspector';

export function MusicInspector({
    music,
    canEdit,
    onChange,
}: {
    music: SelectedTable;
    canEdit: boolean;
    onChange: (value: SelectedTable | null) => void;
}) {
    const { t } = useTranslation('editor');
    const id = useId();
    const { editor, element } = music;
    const items = { auto: t('useChordproKeyIfSpecified'), ...Object.fromEntries(musicKeys.map((key) => [key, key])) };
    return (
        <InspectorSection title={t('music')} icon={<Music />}>
            <Field>
                <FieldLabel htmlFor={id}>{t('key')}</FieldLabel>
                <Select
                    items={items}
                    value={
                        typeof element.musicKey === 'string' && musicKeys.includes(element.musicKey)
                            ? element.musicKey
                            : 'auto'
                    }
                    disabled={!canEdit}
                    onValueChange={(value) => {
                        if (!value || editor.api.isReadOnly()) return;
                        const path =
                            editor.api.findPath(element) ??
                            (typeof element.id === 'string'
                                ? editor.api.node<TElement>({ at: [], match: { id: element.id, type: 'music' } })?.[1]
                                : undefined);
                        if (!path) return;
                        editor.tf.setNodes({ musicKey: value === 'auto' ? null : value }, { at: path });
                        const updated = editor.api.node<TElement>(path);
                        if (updated) onChange({ editor, element: updated[0] });
                    }}
                >
                    <SelectTrigger id={id} className="w-full">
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
        </InspectorSection>
    );
}
