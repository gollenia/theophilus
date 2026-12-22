import { Blocks, Check, Link2, Paintbrush, PanelsTopLeft } from 'lucide-react';
import type { TElement } from 'platejs';
import { useId, useRef, useState } from 'react';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import { parseBlockLink } from '@/components/editor/block-link';
import { type BlockReferenceDesign, blockReferenceDesign } from '@/components/editor/block-reference-design';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';

const options = [
    { value: 'link', label: 'Nur Link', icon: Link2 },
    { value: 'seamless', label: 'Seamless', icon: Blocks },
    { value: 'accordion', label: 'Accordion', icon: PanelsTopLeft },
] as const;

export function BlockReferenceInspector({
    block,
    canEdit,
    onChange,
}: {
    block: SelectedBlock;
    canEdit: boolean;
    onChange: (block: SelectedBlock) => void;
}) {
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
            <InspectorSection title="Blocklink" icon={<Link2 />}>
                <form
                    className="flex gap-2 pt-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const url = inputRef.current?.value.trim() ?? '';
                        if (!parseBlockLink(url)) {
                            setError('Bitte gib einen gültigen Blocklink dieser Anwendung ein.');
                            return;
                        }
                        update({ url });
                        setError('');
                    }}
                >
                    <label className="sr-only" htmlFor={inputId}>
                        Blocklink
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
                        aria-label="Blocklink speichern"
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
            <InspectorSection title="Design" icon={<Paintbrush />}>
                <fieldset className="grid grid-cols-3 gap-2 pt-2" aria-label="Darstellung des Blockverweises">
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
