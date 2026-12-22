import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';

export function useDashboardWidth(initialWidth: boolean, url: string) {
    const { t } = useTranslation('dashboard');
    const [fullWidth, setFullWidth] = useState(initialWidth);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const activeUrl = useRef(url);
    activeUrl.current = url;

    // biome-ignore lint/correctness/useExhaustiveDependencies: Reset pending state when switching dashboard targets.
    useEffect(() => {
        setFullWidth(initialWidth);
        setSaving(false);
        setError('');
    }, [initialWidth, url]);

    async function changeWidth(next: boolean) {
        if (next === fullWidth || saving) return;
        const previous = fullWidth;
        setFullWidth(next);
        setSaving(true);
        setError('');
        try {
            const response = await fetch(url, {
                method: 'PUT',
                headers: csrfHeaders(),
                body: JSON.stringify({ full_width: next }),
            });
            if (!response.ok) throw new Error();
        } catch {
            if (activeUrl.current === url) {
                setFullWidth(previous);
                setError(t('widthError'));
            }
        } finally {
            if (activeUrl.current === url) setSaving(false);
        }
    }

    return { fullWidth, saving, error, changeWidth };
}
