import { Bookmark, Trash2 } from 'lucide-react';
import type { TElement } from 'platejs';
import { useState } from 'react';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { InspectorSection } from '@/components/ui/inspector-section';

export function BlockMarkerInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const [open, setOpen] = useState(false);
    const { editor, element } = block;
    const marker = readBlockMarker(element);
    function update(value: { type: 'emoji' | 'lucide'; icon: string; color?: string } | null) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        if (value) editor.tf.setNodes({ blockMarker: value }, { at: path });
        else editor.tf.unsetNodes('blockMarker', { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ ...block, path, element: updated[0] });
    }
    return (
        <InspectorSection title="Blockmarker" icon={<Bookmark />}>
            <div className="flex items-center gap-2 pt-2">
                <Button type="button" variant="outline" disabled={!canEdit} onClick={() => setOpen(true)}>
                    {marker && <BlockMarkerIcon marker={marker} />}
                    {marker ? 'Icon ändern' : 'Icon wählen'}
                </Button>
                {marker && canEdit && (
                    <ColorPicker
                        label="Markerfarbe"
                        value={marker.color ?? null}
                        onChange={(color) =>
                            update({ type: marker.type, icon: marker.icon, ...(color ? { color } : {}) })
                        }
                    />
                )}
                {marker && canEdit && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Blockmarker entfernen"
                        onClick={() => update(null)}
                    >
                        <Trash2 />
                    </Button>
                )}
            </div>
            {open && (
                <IconSelectorDialog
                    open={open}
                    onOpenChange={setOpen}
                    title="Blockmarker"
                    description="Wähle ein Emoji oder ein Lucide-Symbol."
                    enableColor
                    initialColor={marker?.color ?? null}
                    onSelectIcon={(type, icon, color) => {
                        const selectedColor = type === 'lucide' ? color : marker?.color;
                        update({ type, icon, ...(selectedColor ? { color: selectedColor } : {}) });
                        setOpen(false);
                    }}
                />
            )}
        </InspectorSection>
    );
}
