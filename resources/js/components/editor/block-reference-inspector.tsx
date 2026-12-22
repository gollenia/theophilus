import { Blocks, Check, Link2, Paintbrush, PanelsTopLeft } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { parseBlockLink } from '@/components/editor/block-link';
import { type BlockReferenceDesign, blockReferenceDesign } from '@/components/editor/block-reference-design';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';

export function BlockReferenceInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
    const { t: tEditor } = useTranslation('editor');
    const options = [
        { value: 'link', label: tEditor('linkOnly'), icon: Link2 },
        { value: 'seamless', label: tEditor('seamless'), icon: Blocks },
        { value: 'accordion', label: tEditor('accordion'), icon: PanelsTopLeft },
    ] as const;

    const { editor, element } = block;
    const inputId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState('');
    const selected = blockReferenceDesign(element.referenceDesign);
    function update(properties: { referenceDesign?: BlockReferenceDesign; url?: string }) {
        const path =
            editor.api.findPath(element) ??
            (typeof element.id === 'string'
                ? editor.api.node<TElement>({ at: [], match: { id: element.id } })?.[1]
                : undefined);
        if (!path) return;
        editor.tf.setNodes(properties, { at: path });
        const updated = editor.api.node<TElement>(path);
        if (updated) onChange({ ...block, path, element: updated[0] });
    }
    return (
        <>
            <InspectorSection title={tEditor('blockLink')} icon={<Link2 />}>
                <form
                    className="flex gap-2 pt-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const url = inputRef.current?.value.trim() ?? '';
                        if (!parseBlockLink(url)) {
                            setError(tEditor('invalidBlockLink'));
                            return;
                        }
                        update({ url });
                        setError('');
                    }}
                >
                    <label className="sr-only" htmlFor={inputId}>
                        {tEditor('blockLink')}
                    </label>
                    <Input
                        key={`${element.id}:${element.url}`}
                        ref={inputRef}
                        id={inputId}
                        defaultValue={typeof element.url === 'string' ? element.url : ''}
                        disabled={!canEdit}
                    />
                    <Button
                        type="submit"
                        size="icon"
                        variant="outline"
                        disabled={!canEdit}
                        aria-label={tEditor('saveBlockLink')}
                    >
                        <Check />
                    </Button>
                </form>
                {error && (
                    <p role="alert" className="mt-2 text-sm text-destructive">
                        {error}
                    </p>
                )}
            </InspectorSection>
            <InspectorSection title={tEditor('design')} icon={<Paintbrush />}>
                <fieldset className="grid grid-cols-3 gap-2 pt-2" aria-label={tEditor('blockReferenceAppearance')}>
                    {options.map(({ value, label, icon: Icon }) => (
                        <Button
                            key={value}
                            type="button"
                            variant={selected === value ? 'secondary' : 'outline'}
                            className="h-auto min-w-0 flex-col gap-1 px-1 py-3"
                            aria-pressed={selected === value}
                            disabled={!canEdit}
                            onClick={() => update({ referenceDesign: value })}
                        >
                            <Icon aria-hidden="true" />
                            <span className="text-xs">{label}</span>
                        </Button>
                    ))}
                </fieldset>
            </InspectorSection>
        </>
    );
}
