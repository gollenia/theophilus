import { Trash2 } from 'lucide-react';
import type { TElement } from 'platejs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';

export function BlockMarkerInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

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
        <>
            <div className="flex items-center gap-2 pt-2">
                <Button type="button" variant="outline" disabled={!canEdit} onClick={() => setOpen(true)}>
                    {marker && <BlockMarkerIcon marker={marker} />}
                    {marker ? tEditor('changeIcon') : tEditor('chooseIcon')}
                </Button>
                {marker && canEdit && (
                    <ColorPicker
                        label={tEditor('markerColor')}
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
                        aria-label={tEditor('removeBlockMarker')}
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
                    title={tEditor('blockMarker')}
                    description={tEditor('chooseAnEmojiOrALucide')}
                    enableColor
                    initialColor={marker?.color ?? null}
                    onSelectIcon={(type, icon, color) => {
                        const selectedColor = type === 'lucide' ? color : marker?.color;
                        update({ type, icon, ...(selectedColor ? { color: selectedColor } : {}) });
                        setOpen(false);
                    }}
                />
            )}
        </>
    );
}
