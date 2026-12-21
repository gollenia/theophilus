import { format } from 'date-fns';
import { Bell, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { jsonRequest } from '@/components/views/table/propertyValueApi';
import { show, update } from '@/routes/articles/reminder';

export function ArticleReminder({
    workspace,
    article,
    focusReminder,
}: {
    workspace: string;
    article: number;
    focusReminder?: (input: HTMLInputElement) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [saved, setSaved] = useState<string>();
    const [date, setDate] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        fetch(show.url({ workspace, article }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
            cache: attempt ? 'reload' : 'no-store',
        })
            .then(async (response) => {
                if (!response.ok) throw new Error();
                const data: { date: string | null } = await response.json();
                if (controller.signal.aborted) return;
                setSaved(data.date ?? '');
                setDate(data.date ?? '');
            })
            .catch(() => {
                if (!controller.signal.aborted) setError('Erinnerung konnte nicht geladen werden.');
            });
        return () => controller.abort();
    }, [workspace, article, attempt]);

    useEffect(() => {
        if (saved === undefined || !focusReminder) return;
        const frame = requestAnimationFrame(() => {
            if (input.current) focusReminder(input.current);
        });
        return () => cancelAnimationFrame(frame);
    }, [saved, focusReminder]);
    async function save(value: string) {
        setSaving(true);
        setError('');
        try {
            await jsonRequest(update.url({ workspace, article }), {
                date: value || null,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            });
            setSaved(value);
            setDate(value);
        } catch {
            setError('Erinnerung konnte nicht gespeichert werden.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <InspectorSection title="Erinnerung" icon={<Bell />}>
            <form
                className="grid gap-2 pt-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (saved !== undefined && date !== saved && !saving) void save(date);
                }}
            >
                <div className="flex items-center gap-2">
                    <Input
                        ref={input}
                        type="date"
                        aria-label="Erinnerungsdatum"
                        value={date}
                        min={format(new Date(), 'yyyy-MM-dd')}
                        disabled={saving || saved === undefined}
                        onChange={(event) => setDate(event.target.value)}
                    />
                    {saved && (
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={saving}
                            aria-label="Erinnerung entfernen"
                            title="Erinnerung entfernen"
                            onClick={() => save('')}
                        >
                            <X />
                        </Button>
                    )}
                </div>
                <p className="text-xs text-muted-foreground">Nur für dich in der Postbox und im Kalender.</p>
                {saved !== undefined && date !== saved && (
                    <Button type="submit" size="sm" disabled={saving}>
                        {date ? 'Erinnerung speichern' : 'Erinnerung entfernen'}
                    </Button>
                )}
                {error && (
                    <p role="alert" className="text-xs text-destructive">
                        {error}
                    </p>
                )}
                {error && saved === undefined && (
                    <Button variant="outline" type="button" size="sm" onClick={() => retry((n) => n + 1)}>
                        Erneut laden
                    </Button>
                )}
            </form>
        </InspectorSection>
    );
}
