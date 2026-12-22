import { CircleAlert, CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConnectionIcon, useOnline } from '@/components/workspace/ConnectionIndicator';
import { documentConnectionMessage, documentConnectionReason } from './document-connection';
import { documentSaveIndicator } from './document-save-indicator';

export type DocumentSaveIndicatorProps = {
    state: 'saved' | 'saving' | 'error';
    serverRequestFailed: boolean;
    disconnected: boolean;
    refreshFailed: boolean;
    canEdit: boolean;
    locallySaved: boolean;
    storageError: boolean;
    retry?: () => void;
};

export function DocumentSaveIndicator(props: DocumentSaveIndicatorProps) {
    const { t: tEditor } = useTranslation('editor');

    const { state, serverRequestFailed, disconnected, refreshFailed, retry } = props;
    const online = useOnline();
    const indicator = documentSaveIndicator(state, online, serverRequestFailed, disconnected, refreshFailed);
    if (!indicator) return null;
    const { icon } = indicator;
    const label = tEditor(indicator.label);
    const reason = documentConnectionReason(online, serverRequestFailed);
    const title = reason ? [label, tEditor(documentConnectionMessage({ ...props, reason }).detail)].join('. ') : label;
    if (online && serverRequestFailed && retry) {
        const action = tEditor('retrySave', { title });
        return (
            <button
                type="button"
                onClick={retry}
                title={action}
                aria-label={action}
                className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
                <CloudOff aria-hidden="true" className="size-4" />
            </button>
        );
    }
    if (icon === 'off') return <ConnectionIcon label={label} title={title} />;

    return (
        <span
            role="status"
            aria-label={label}
            title={title}
            className="flex size-9 items-center justify-center text-muted-foreground"
        >
            <CircleAlert aria-hidden="true" className="size-4" />
        </span>
    );
}
