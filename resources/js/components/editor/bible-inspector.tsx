import { BookOpen, MessageSquare, Pencil, Text } from 'lucide-react';
import type { TElement } from 'platejs';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setBibleDisplay } from '@/components/editor/bible-display';
import type { SelectedBlock } from '@/components/editor/block-inspector';
import {
    BibleDialog,
    type BibleDisplay,
    fetchBibleVerses,
    type Reference,
} from '@/components/editor/plugins/bible-kit';
import { Button } from '@/components/ui/button';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Switch } from '@/components/ui/switch';

export function BibleInspector({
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
        { value: 'none', label: tEditor('noEmbed'), icon: BookOpen },
        { value: 'popup', label: tEditor('popup'), icon: MessageSquare },
        { value: 'inline', label: tEditor('inline'), icon: Text },
    ] as const;

    const group = useId();
    const [editing, setEditing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const active = useRef(0);
    useEffect(
        () => () => {
            active.current++;
        },
        [],
    );
    const reference = block.element as Reference;
    const selected = reference.display ?? 'popup';
    const { editor } = block;
    function findCurrent() {
        return typeof reference.id === 'string'
            ? editor.api.node<TElement>({ at: [], match: { id: reference.id } })
            : editor.api.node<TElement>(block.path);
    }
    function refresh() {
        const current = findCurrent();
        if (current) onChange({ ...block, element: current[0], path: current[1] });
    }
    async function changeDisplay(display: BibleDisplay) {
        const operation = ++active.current;
        setError('');
        setLoading(true);
        try {
            const updated = await setBibleDisplay(
                editor,
                block.path,
                reference,
                display,
                fetchBibleVerses,
                () => operation === active.current,
            );
            if (updated) onChange({ ...block, element: updated[0], path: updated[1] });
        } catch (error) {
            if (operation === active.current)
                setError(error instanceof Error ? error.message : tEditor('couldNotLoadBibleText'));
        } finally {
            if (operation === active.current) setLoading(false);
        }
    }
    return (
        <InspectorSection title={tEditor('biblePassage')} icon={<BookOpen />}>
            <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{reference.label}</span>
                    {canEdit && (
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={tEditor('editBiblePassage')}
                            onClick={() => setEditing(true)}
                        >
                            <Pencil />
                        </Button>
                    )}
                </div>
                <fieldset disabled={!canEdit || loading}>
                    <legend className="mb-2 text-sm">{tEditor('displayMode')}</legend>
                    <div className="grid grid-cols-3 gap-2">
                        {options.map(({ value, label, icon: Icon }) => (
                            <label
                                key={value}
                                className="relative cursor-pointer has-disabled:cursor-not-allowed has-disabled:opacity-60"
                            >
                                <input
                                    type="radio"
                                    name={group}
                                    value={value}
                                    checked={selected === value}
                                    onChange={() => {
                                        void changeDisplay(value);
                                    }}
                                    className="peer sr-only"
                                />
                                <span className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border border-neutral-300 px-1 py-2 text-center text-xs hover:bg-accent peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring dark:border-neutral-700">
                                    <Icon aria-hidden="true" className="size-6" />
                                    <span>{label}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                {selected === 'inline' && (
                    <div className="flex items-center justify-between gap-3">
                        <label htmlFor={`${group}-verse-per-line`} className="text-sm">
                            {tEditor('oneVersePerLine')}
                        </label>
                        <Switch
                            id={`${group}-verse-per-line`}
                            checked={reference.versePerLine === true}
                            disabled={!canEdit || loading}
                            onCheckedChange={(checked) => {
                                const current = findCurrent();
                                if (!current) return;
                                editor.tf.setNodes({ versePerLine: checked }, { at: current[1] });
                                refresh();
                            }}
                        />
                    </div>
                )}
                {loading && (
                    <p role="status" className="text-xs text-muted-foreground">
                        {tEditor('loadingBibleText')}
                    </p>
                )}
                {error && (
                    <p role="alert" className="text-xs text-destructive">
                        {error}
                    </p>
                )}
            </div>
            {editing && (
                <BibleDialog
                    editor={editor}
                    initial={reference}
                    onClose={() => {
                        setEditing(false);
                        refresh();
                    }}
                />
            )}
        </InspectorSection>
    );
}
