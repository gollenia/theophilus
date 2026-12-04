import { BibleDialog, type BibleReference, type Reference } from '@/components/editor/plugins/bible-kit';

export function parseBibleReference(value: string | null | undefined): BibleReference | null {
    if (!value) return null;
    try {
        const data = JSON.parse(value);
        if (
            typeof data?.label !== 'string' ||
            typeof data?.book !== 'string' ||
            typeof data?.translation !== 'string' ||
            !Number.isInteger(data?.chapter) ||
            !Number.isInteger(data?.start) ||
            !Number.isInteger(data?.end)
        )
            return null;
        return data;
    } catch {
        return null;
    }
}

export function BibleReferenceEditor({
    value,
    onSave,
    onClose,
}: {
    value: string | null | undefined;
    onSave: (value: string | null) => void;
    onClose: () => void;
}) {
    const reference = parseBibleReference(value);
    const initial: Reference | null = reference
        ? { ...reference, type: 'bible_reference', children: [{ text: '' }] }
        : null;
    return (
        <BibleDialog
            initial={initial}
            onClose={onClose}
            onSelect={(next) => onSave(JSON.stringify(next))}
            onClear={() => {
                onSave(null);
                onClose();
            }}
        />
    );
}
