import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent } from '@/components/ui/popover';
import { columnTexts, textSuggestions } from '../textSuggestions';
import type { CollectionEntry } from '../types';

export function TextEditor({
    value,
    onSave,
    onClose,
    onDraft,
    clearDraft,
    validate,
    suggestions,
    selectOnOpen = false,
}: {
    selectOnOpen?: boolean;
    suggestions?: { entries: CollectionEntry[]; propertyId: number; entryId: number };
    validate?: (draft: string) => string;
    onDraft?: (draft: string) => void;
    clearDraft?: () => void;
    value: string;
    onSave: (value: string) => void;
    onClose: (save?: boolean) => void;
}) {
    const [draft, setDraft] = useState(value);
    const input = useRef<HTMLInputElement>(null);
    const saved = useRef(false);
    const { entries, propertyId, entryId } = suggestions ?? {};
    const candidates = useMemo(
        () =>
            entries && propertyId != null && entryId != null ? columnTexts(entries, propertyId, entryId) : undefined,
        [entries, propertyId, entryId],
    );
    const [matches, setMatches] = useState<string[]>([]);
    const completion = matches.length === 1 ? matches[0] : undefined;
    useLayoutEffect(() => {
        if (completion) input.current?.setSelectionRange(draft.length, completion.length);
    }, [completion, draft]);

    function commit(text: string) {
        saved.current = true;
        onSave(text);
        onClose();
    }
    useLayoutEffect(() => {
        input.current?.focus();
        if (selectOnOpen) input.current?.select();
    }, [selectOnOpen]);
    useEffect(() => clearDraft, [clearDraft]);
    return (
        <>
            <Input
                ref={input}
                data-cell-navigation="arrows"
                className="h-full w-full rounded-none border-0 shadow-none focus-visible:ring-0"
                autoComplete={suggestions ? 'off' : undefined}
                aria-autocomplete={suggestions ? 'both' : undefined}
                value={completion ? draft + completion.slice(draft.length) : draft}
                onSelect={(event) => {
                    const field = event.currentTarget;
                    if (
                        completion &&
                        (field.selectionStart !== draft.length || field.selectionEnd !== field.value.length)
                    )
                        setMatches([]);
                }}
                onChange={(event) => {
                    event.currentTarget.setCustomValidity(validate?.(event.target.value) ?? '');
                    saved.current = false;
                    if (candidates) {
                        const field = event.currentTarget;
                        const change = event.nativeEvent as InputEvent;
                        const suggest =
                            !change.isComposing &&
                            change.inputType === 'insertText' &&
                            field.selectionStart === field.value.length;
                        setMatches(suggest ? textSuggestions(candidates, field.value) : []);
                    }
                    setDraft(event.target.value);
                    onDraft?.(event.target.value);
                }}
                onBlur={(event) => {
                    if (!event.currentTarget.validity.valid) return onClose(false);
                    if (!saved.current) onSave(draft);
                    onClose();
                }}
                onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    // The grid reads selectionStart/End in the same event. Remove the
                    // selected suffix before it decides whether to move to another cell.
                    if (completion && (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')) {
                        const field = event.currentTarget;
                        field.setRangeText('', draft.length, field.value.length, 'end');
                        setMatches([]);
                    }
                    if ((event.key === 'Enter' || event.key === 'Tab') && !event.currentTarget.reportValidity()) {
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        commit(completion ?? draft);
                    }
                    if (event.key === 'Tab') {
                        saved.current = true;
                        onSave(completion ?? draft);
                    }
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        saved.current = true;
                        onClose(false);
                    }
                }}
            />
            {matches.length > 1 && (
                <Popover open>
                    <PopoverContent
                        anchor={input}
                        align="start"
                        initialFocus={false}
                        finalFocus={false}
                        className="w-(--anchor-width) min-w-40 max-w-[90vw] gap-0 p-1"
                    >
                        {matches.map((text) => (
                            <Button
                                key={text}
                                variant="ghost"
                                tabIndex={-1}
                                className="justify-start font-normal"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => commit(text)}
                            >
                                <span className="truncate">{text}</span>
                            </Button>
                        ))}
                    </PopoverContent>
                </Popover>
            )}
        </>
    );
}
