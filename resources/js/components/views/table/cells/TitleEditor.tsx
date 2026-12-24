import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

export function TitleEditor({
    title,
    onSave,
    onClose,
}: {
    title: string;
    onSave: (title: string) => void;
    onClose: (save?: boolean) => void;
}) {
    const [value, setValue] = useState(title);
    const input = useRef<HTMLInputElement>(null);
    const saved = useRef(false);
    useEffect(() => input.current?.focus(), []);

    return (
        <Input
            ref={input}
            data-cell-navigation="arrows"
            className="h-full w-full rounded-none border-0 shadow-none focus-visible:ring-0"
            value={value}
            onChange={(event) => {
                saved.current = false;
                setValue(event.target.value);
            }}
            onBlur={() => {
                if (!saved.current) onSave(value);
                onClose();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    saved.current = true;
                    onSave(value);
                    onClose();
                }
                if (event.key === 'Tab') {
                    saved.current = true;
                    onSave(value);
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
