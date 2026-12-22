import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { formatDuration, parseDuration } from '../propertyFormatting';

export function DurationEditor({
    value,
    onSave,
    onClose,
}: {
    value: number | string | null;
    onSave: (value: number | null) => void;
    onClose: (save?: boolean) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const [draft, setDraft] = useState(formatDuration(value));
    const input = useRef<HTMLInputElement>(null);
    const saved = useRef(false);
    useEffect(() => input.current?.focus(), []);
    function commit(): boolean {
        const parsed = parseDuration(draft);
        if (parsed === undefined) {
            input.current?.setCustomValidity(tView('durationInvalid'));
            input.current?.reportValidity();
            return false;
        }
        saved.current = true;
        onSave(parsed);
        return true;
    }
    return (
        <Input
            ref={input}
            aria-label={tView('durationHint')}
            placeholder={tView('durationPlaceholder')}
            className="h-full w-full rounded-none border-0 shadow-none"
            value={draft}
            onChange={(event) => {
                event.target.setCustomValidity('');
                saved.current = false;
                setDraft(event.target.value);
            }}
            onBlur={() => {
                if (saved.current || commit()) onClose();
            }}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    if (commit()) onClose();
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
