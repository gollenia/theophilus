import i18n from 'i18next';
import { Bookmark, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockMarkerInspector } from '@/components/editor/block-marker-inspector';
import type { AnnotationsState } from '@/components/editor/use-annotations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { InspectorSection } from '@/components/ui/inspector-section';
import { useFormatters } from '@/i18n';
import { readBlockMarker } from './block-marker';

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
    const marker = readBlockMarker(block.element);
    const formats = useFormatters();
    // Notes can arrive after selection. Respect manual toggles until the selected block changes.
    const [expanded, setExpanded] = useState<boolean>();
    const hasContent = !!marker || items.length > 0 || annotations.draftBlockId === blockId;
    if (!canEdit && !hasContent) return null;
    return (
        <InspectorSection
            title={tEditor('marginalia')}
            icon={<Bookmark />}
            open={expanded ?? hasContent}
            onOpenChange={setExpanded}
        >
            <div className="space-y-1">
                {(canEdit || marker) && (
                    <div className="flex min-h-8 items-center justify-between gap-2">
                        <p className="text-sm font-medium">{tEditor('blockMarker')}</p>
                        <BlockMarkerInspector block={block} marker={marker} canEdit={canEdit} onChange={onChange} />
                    </div>
                )}
                {(canEdit || items.length > 0) && (
                    <div>
                        <div className="flex min-h-8 items-center justify-between gap-2">
                            <p className="flex items-center gap-2 text-sm font-medium">
                                {tEditor('marginNotes')}
                                {items.length > 0 && (
                                    <Badge variant="secondary" size="sm" className="rounded-full">
                                        {formats.number(items.length)}
                                    </Badge>
                                )}
                            </p>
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
                        {items.length > 0 && (
                            <div className="mt-1 space-y-2 border-t pt-2">
                                {items.map((item) => (
                                    <div key={item.id} className="flex items-center gap-2">
                                        <span className="min-w-0 flex-1 truncate text-sm" title={item.body}>
                                            {item.body}
                                        </span>
                                        {canEdit && (
                                            <ColorPicker
                                                label={tEditor('marginNoteColor')}
                                                value={
                                                    item.annotation_color === 'neutral' ||
                                                    item.annotation_color === 'gray'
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
                        )}
                        {error && (
                            <p role="alert" className="mt-2 text-xs text-destructive">
                                {error}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </InspectorSection>
    );
}
