import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

export function TextEditor({
    value,
    onSave,
    onClose,
    onDraft,
    clearDraft,
    validate,
}: {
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
    useEffect(() => input.current?.focus(), []);
    useEffect(() => clearDraft, [clearDraft]);
    return (
        <Input
            ref={input}
            data-cell-navigation="arrows"
            className="h-full w-full rounded-none border-0 shadow-none focus-visible:ring-0"
            value={draft}
            onChange={(event) => {
                event.currentTarget.setCustomValidity(validate?.(event.target.value) ?? '');
                saved.current = false;
                setDraft(event.target.value);
                onDraft?.(event.target.value);
            }}
            onBlur={(event) => {
                if (!event.currentTarget.validity.valid) return onClose(false);
                if (!saved.current) onSave(draft);
                onClose();
            }}
            onKeyDown={(event) => {
                if ((event.key === 'Enter' || event.key === 'Tab') && !event.currentTarget.reportValidity()) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
                if (event.key === 'Enter') {
                    event.preventDefault();
                    saved.current = true;
                    onSave(draft);
                    onClose();
                }
                if (event.key === 'Tab') {
                    saved.current = true;
                    onSave(draft);
                }
                if (event.key === 'Escape') {
                    event.preventDefault();
                    saved.current = true;
                    onClose(false);
                }
            }}
        />
    );
}
