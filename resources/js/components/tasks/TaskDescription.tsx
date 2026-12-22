import { type RefObject, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Textarea } from '@/components/ui/textarea';

type Props = {
    input: RefObject<HTMLTextAreaElement | null>;
    description: string | null;
    editing: boolean;
    setEditing: (editing: boolean) => void;
    save: (description: string | null) => void;
};

export function TaskDescription({ input, description, editing, setEditing, save }: Props) {
    const { t: tPlan } = useTranslation('planning');

    useEffect(() => {
        if (editing) input.current?.focus();
    }, [editing, input]);

    if (!editing) {
        if (!description?.trim()) return null;
        return (
            <button
                type="button"
                className="mt-1 block w-full cursor-text wrap-anywhere text-left text-sm whitespace-pre-wrap text-muted-foreground hover:text-foreground"
                onClick={() => setEditing(true)}
            >
                {description}
            </button>
        );
    }

    return (
        <Textarea
            ref={input}
            aria-label={tPlan('editDescription')}
            className="mt-1 max-h-64 select-text border-neutral-300 dark:border-neutral-700"
            placeholder={tPlan('descriptionPlaceholder')}
            defaultValue={description ?? ''}
            maxLength={20000}
            onContextMenu={(event) => event.stopPropagation()}
            onBlur={(event) => {
                const value = event.currentTarget.value;
                setEditing(false);
                if (value !== (description ?? '')) save(value.trim() ? value : null);
            }}
            onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Escape') {
                    event.stopPropagation();
                    event.preventDefault();
                    setEditing(false);
                } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    event.currentTarget.blur();
                }
            }}
        />
    );
}
