import { router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type SettingsPage, settingsNavigationUrl } from '@/components/workspace/SettingsNavigation';
import { readSettingsFrameMessage } from '@/components/workspace/settingsFrameMessage';
import { SETTINGS_FRAME_NAME } from '@/components/workspace/settingsNavigationItems';

export function SettingsDialog({ page, onClose }: { page: SettingsPage | null; onClose: () => void }) {
    const frame = useRef<HTMLIFrameElement>(null);
    useEffect(() => {
        function onMessage(event: MessageEvent) {
            const type = readSettingsFrameMessage(event, window.location.origin, frame.current?.contentWindow);
            if (type === 'theophilus:settings-user-updated') router.reload({ only: ['auth'] });
            if (type === 'theophilus:settings-calendar-updated') router.reload({ only: ['googleCalendarConnected'] });
            if (type === 'theophilus:settings-close') onClose();
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [onClose]);
    return (
        <Dialog
            open={page !== null}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            {page && (
                <DialogContent className="block h-[min(85dvh,52rem)] w-[calc(100%-2rem)] overflow-hidden p-0 sm:max-w-5xl">
                    <DialogTitle className="sr-only">Einstellungen</DialogTitle>
                    <DialogDescription className="sr-only">Persönliche Einstellungen und Verwaltung</DialogDescription>
                    <iframe
                        ref={frame}
                        name={SETTINGS_FRAME_NAME}
                        title="Einstellungen"
                        src={settingsNavigationUrl(page)}
                        className="size-full border-0"
                    />
                </DialogContent>
            )}
        </Dialog>
    );
}
