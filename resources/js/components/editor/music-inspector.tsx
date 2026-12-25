import { Music } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Switch } from '@/components/ui/switch';
import type { SourceInspectorProps } from './source-registry';

export default function MusicInspector({ source, canEdit, onChange }: SourceInspectorProps) {
    const { t } = useTranslation('editor');
    const id = useId();
    const { editor, element } = source;
    return (
        <InspectorSection title={t('music')} icon={<Music />}>
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className="text-sm">
                    {t('showGuitarChords')}
                </label>
                <Switch
                    id={id}
                    checked={element.showGuitarChords !== false}
                    disabled={!canEdit}
                    onCheckedChange={(checked) => {
                        if (editor.api.isReadOnly()) return;
                        const path =
                            editor.api.findPath(element) ??
                            (typeof element.id === 'string'
                                ? editor.api.node<TElement>({ at: [], match: { id: element.id, type: 'music' } })?.[1]
                                : undefined);
                        if (!path) return;
                        editor.tf.setNodes({ showGuitarChords: checked }, { at: path });
                        const updated = editor.api.node<TElement>(path);
                        if (updated) onChange({ editor, element: updated[0] });
                    }}
                />
            </div>
        </InspectorSection>
    );
}
