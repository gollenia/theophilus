import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Widget } from '../../dashboardTypes';
import { greetingFor } from './greetings';

export function GreetingHeadingWidget({ widget }: { widget: Widget }) {
    const { t } = useTranslation('dashboard');
    const { auth } = usePage<{ auth: { user: { name: string; first_name?: string | null } | null } }>().props;
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const update = () => setNow(new Date());
        const timer = setInterval(update, 60_000);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);

    const showName = widget.greeting?.show_name !== false;
    return (
        <h2 className="min-w-0 truncate text-xl font-semibold">
            {greetingFor(
                now,
                widget.id,
                showName ? auth.user?.name : undefined,
                showName ? auth.user?.first_name : undefined,
                t,
            )}
        </h2>
    );
}
