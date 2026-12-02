import { TextEditor } from './TextCell';

export function NumberEditor({
    value,
    onSave,
    onClose,
}: {
    value: number | string | null;
    onSave: (value: number | null) => void;
    onClose: (save?: boolean) => void;
}) {
    return (
        <TextEditor
            value={value?.toString() ?? ''}
            onClose={onClose}
            onSave={(draft) => onSave(draft === '' ? null : Number(draft))}
        />
    );
}
