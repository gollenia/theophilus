import { BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

function currentPermission(): NotificationPermission | 'unsupported' {
    return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export function InboxNotificationPermission() {
    const { t: tLib } = useTranslation('library');

    const [permission, setPermission] = useState(currentPermission);
    const [error, setError] = useState(false);
    useEffect(() => {
        function refresh() {
            setPermission(currentPermission());
        }
        window.addEventListener('focus', refresh);
        return () => window.removeEventListener('focus', refresh);
    }, []);

    if (permission === 'granted' || permission === 'unsupported') return null;
    if (permission === 'denied') {
        return (
            <p className="border-b border-neutral-300 px-4 py-3 text-xs text-muted-foreground dark:border-neutral-700">
                {tLib('blocked')}
            </p>
        );
    }
    return (
        <div className="border-b border-neutral-300 px-2 py-2 dark:border-neutral-700">
            <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-auto w-full justify-start whitespace-normal text-left"
                onClick={() => {
                    setError(false);
                    void Notification.requestPermission()
                        .then(setPermission)
                        .catch(() => setError(true));
                }}
            >
                <BellRing aria-hidden="true" /> {tLib('allowNotifications')}
            </Button>
            {error && (
                <p role="alert" className="px-2 text-xs text-destructive">
                    {tLib('permissionError')}
                </p>
            )}
        </div>
    );
}
