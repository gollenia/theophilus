import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

export function TextEditor({
    value,
    onSave,
    onClose,
}: {
    value: string;
    onSave: (value: string) => void;
    onClose: (save?: boolean) => void;
}) {
    const [draft, setDraft] = useState(value);
    const input = useRef<HTMLInputElement>(null);
    const saved = useRef(false);
    useEffect(() => input.current?.focus(), []);
    return (
        <Input
            ref={input}
            className="h-full w-full rounded-none border-0 shadow-none focus-visible:ring-0"
            value={draft}
            onChange={(event) => {
                saved.current = false;
                setDraft(event.target.value);
            }}
            onBlur={() => {
                if (!saved.current) onSave(draft);
                onClose();
            }}
            onKeyDown={(event) => {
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
