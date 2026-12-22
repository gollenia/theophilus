import i18n from 'i18next';
import { Bookmark, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockMarkerInspector } from '@/components/editor/block-marker-inspector';
import type { AnnotationsState } from '@/components/editor/use-annotations';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { InspectorSection } from '@/components/ui/inspector-section';

export function MarginaliaInspector({
    block,
    canEdit,
    onChange,
    annotations,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
    annotations: AnnotationsState;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [error, setError] = useState('');
    const blockId = typeof block.element.id === 'string' ? block.element.id : '';
    const items = annotations.annotations.filter((item) => item.block_id === blockId);
    return (
        <InspectorSection title={tEditor('marginalia')} icon={<Bookmark />}>
            <div className="space-y-4 pt-2">
                <div>
                    <p className="text-sm font-medium">{tEditor('blockMarker')}</p>
                    <BlockMarkerInspector block={block} canEdit={canEdit} onChange={onChange} />
                </div>
                <div>
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{tEditor('marginNotes')}</p>
                        {canEdit && (
                            <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={tEditor('addMarginNote')}
                                disabled={!blockId}
                                onClick={() => annotations.startDraft(blockId)}
                            >
                                <Plus />
                            </Button>
                        )}
                    </div>
                    {items.length === 0 && (
                        <p className="text-xs text-muted-foreground">{tEditor('noMarginNotesForThisBlock')}</p>
                    )}
                    <div className="space-y-2">
                        {items.map((item) => (
                            <div key={item.id} className="flex items-center gap-2">
                                <span className="min-w-0 flex-1 truncate text-sm" title={item.body}>
                                    {item.body}
                                </span>
                                {canEdit && (
                                    <ColorPicker
                                        label={tEditor('marginNoteColor')}
                                        value={
                                            item.annotation_color === 'neutral' || item.annotation_color === 'gray'
                                                ? null
                                                : item.annotation_color
                                        }
                                        onChange={(color) => {
                                            setError('');
                                            void annotations
                                                .updateFields(item.id, { annotation_color: color ?? 'neutral' })
                                                .catch(() => setError(i18n.t('editor:colorSaveFailed')));
                                        }}
                                    />
                                )}
                            </div>
                        ))}
                    </div>
                    {error && (
                        <p role="alert" className="mt-2 text-xs text-destructive">
                            {error}
                        </p>
                    )}
                </div>
            </div>
        </InspectorSection>
    );
}
