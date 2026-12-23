import { CloudOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ControlTooltip } from '@/components/ui/tooltip';

function subscribeToNetwork(callback: () => void) {
    window.addEventListener('online', callback);
    window.addEventListener('offline', callback);
    return () => {
        window.removeEventListener('online', callback);
        window.removeEventListener('offline', callback);
    };
}

export function useOnline() {
    return useSyncExternalStore(
        subscribeToNetwork,
        () => navigator.onLine,
        () => true,
    );
}

export function ConnectionIndicator({ disconnected }: { disconnected: boolean }) {
    const { t } = useTranslation('navigation');
    const online = useOnline();
    if (online && !disconnected) return null;
    return <ConnectionIcon label={online ? t('topbar.disconnected') : t('topbar.offline')} />;
}

export function ConnectionIcon({ label, title = label }: { label: string; title?: string }) {
    return (
        <ControlTooltip label={title}>
            <span
                role="status"
                aria-label={label}
                className="flex size-9 items-center justify-center text-muted-foreground"
            >
                <CloudOff aria-hidden="true" className="size-4" />
            </span>
        </ControlTooltip>
    );
}
