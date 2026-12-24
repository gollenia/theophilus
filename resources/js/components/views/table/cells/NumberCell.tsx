import { useTranslation } from 'react-i18next';
import { TextEditor } from './TextCell';

export function NumberEditor({
    value,
    onSave,
    onClose,
    onDraft,
    clearDraft,
    selectOnOpen,
}: {
    selectOnOpen?: boolean;
    onDraft?: (value: number | null) => void;
    clearDraft?: () => void;
    value: number | string | null;
    onSave: (value: number | null) => void;
    onClose: (save?: boolean) => void;
}) {
    const { t } = useTranslation('collections');
    function parse(draft: string) {
        return draft.trim() === '' ? null : Number(draft.replace(',', '.'));
    }
    return (
        <TextEditor
            selectOnOpen={selectOnOpen}
            value={
                value
                    ?.toString()
                    .replace(/(\.\d*?)0+$/, '$1')
                    .replace(/\.$/, '') ?? ''
            }
            onClose={onClose}
            validate={(draft) => {
                const parsed = parse(draft);
                return parsed === null || Number.isFinite(parsed) ? '' : t('numberInvalid');
            }}
            onSave={(draft) => onSave(parse(draft))}
            onDraft={(draft) => onDraft?.(parse(draft))}
            clearDraft={clearDraft}
        />
    );
}
