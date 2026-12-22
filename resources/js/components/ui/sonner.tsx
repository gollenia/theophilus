import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { isDarkMode, subscribeToThemeChanges } from '@/lib/theme';

export { toast } from 'sonner';
export { completeProgressToast, progressToast } from '@/components/ui/toast-progress';

export function Toaster(props: ToasterProps) {
    const { t } = useTranslation('common');
    const dark = useSyncExternalStore(subscribeToThemeChanges, isDarkMode, () => false);
    return (
        <Sonner
            theme={dark ? 'dark' : 'light'}
            position="bottom-right"
            richColors
            closeButton
            containerAriaLabel={t('notifications')}
            icons={{
                success: <CircleCheck className="size-4" />,
                info: <Info className="size-4" />,
                warning: <TriangleAlert className="size-4" />,
                error: <OctagonX className="size-4" />,
                loading: <LoaderCircle className="size-4 animate-spin" />,
            }}
            style={
                {
                    '--normal-bg': 'var(--popover)',
                    '--normal-text': 'var(--popover-foreground)',
                    '--normal-border': 'var(--border)',
                    '--border-radius': 'var(--radius)',
                } as CSSProperties
            }
            toastOptions={{ closeButtonAriaLabel: t('closeNotification') }}
            {...props}
        />
    );
}
