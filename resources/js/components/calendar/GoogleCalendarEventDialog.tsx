import { Link } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { initialEventRange } from '@/components/calendar/googleCalendarEvents';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { store } from '@/routes/google-calendar';
import { index as calendarSettings } from '@/routes/settings/google-calendar';

function EventForm({ saving, setSaving }: { saving: boolean; setSaving: (saving: boolean) => void }) {
    const { t: tPlan } = useTranslation('planning');

    const {
        connected,
        calendars,
        loading,
        error: calendarError,
        selectedCalendarId,
        initialStart,
        setCreateOpen,
        refresh,
    } = useGoogleCalendar();
    const writable = calendars.filter((calendar) => calendar.writable);
    const [calendarId, setCalendarId] = useState('');
    const [title, setTitle] = useState('');
    const [start, setStart] = useState(() => initialEventRange(initialStart).start);
    const [end, setEnd] = useState(() => initialEventRange(initialStart).end);
    const [location, setLocation] = useState('');
    const [description, setDescription] = useState('');
    const [created, setCreated] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!calendarId && writable.length)
            setCalendarId(
                writable.find((item) => item.id === selectedCalendarId)?.id ??
                    writable.find((item) => item.primary)?.id ??
                    writable[0].id,
            );
    }, [calendarId, writable, selectedCalendarId]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving || created) return;
        setSaving(true);
        setError('');
        try {
            const response = await fetch(store.url(), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({
                    calendar_id: calendarId,
                    title,
                    start,
                    end,
                    location,
                    description,
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                const message = Object.values(data.errors ?? {}).flat()[0];
                throw new Error(typeof message === 'string' ? message : tPlan('eventFailed'));
            }
            setCreated(true);
            refresh();
        } catch (exception) {
            setError(exception instanceof Error ? exception.message : tPlan('eventFailed'));
        } finally {
            setSaving(false);
        }
    }

    if (!connected)
        return (
            <>
                <DialogDescription>{tPlan('connectFirst')}</DialogDescription>
                <Button render={<Link href={calendarSettings()} />}>{tPlan('connect')}</Button>
            </>
        );
    if (created)
        return (
            <>
                <DialogDescription>{tPlan('eventCreated')}</DialogDescription>
                <DialogFooter>
                    <Button onClick={() => setCreateOpen(false)}>{tPlan('done')}</Button>
                </DialogFooter>
            </>
        );
    return (
        <form onSubmit={submit} className="space-y-4">
            <DialogDescription>{tPlan('createIntro')}</DialogDescription>
            {calendarError && (
                <p role="alert" className="text-sm text-destructive">
                    {calendarError}
                </p>
            )}
            <div className="space-y-1.5">
                <Label htmlFor="event-calendar">{tPlan('calendar')}</Label>
                <Select
                    value={calendarId}
                    onValueChange={(value) => setCalendarId(value ?? '')}
                    items={writable.map((item) => ({ value: item.id, label: item.name }))}
                >
                    <SelectTrigger id="event-calendar" className="w-full">
                        <SelectValue placeholder={loading ? tPlan('loadingCalendars') : tPlan('selectCalendar')} />
                    </SelectTrigger>
                    <SelectContent>
                        {writable.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                                {item.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            {!loading && !writable.length && <p className="text-sm text-muted-foreground">{tPlan('noWritable')}</p>}
            <div className="space-y-1.5">
                <Label htmlFor="event-title">{tPlan('title')}</Label>
                <Input
                    id="event-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    maxLength={255}
                />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="event-start">{tPlan('start')}</Label>
                    <Input
                        id="event-start"
                        type="datetime-local"
                        value={start}
                        onChange={(event) => setStart(event.target.value)}
                        required
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="event-end">{tPlan('end')}</Label>
                    <Input
                        id="event-end"
                        type="datetime-local"
                        value={end}
                        onChange={(event) => setEnd(event.target.value)}
                        required
                    />
                </div>
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="event-location">{tPlan('location')}</Label>
                <Input
                    id="event-location"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    maxLength={1000}
                />
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="event-description">{tPlan('description')}</Label>
                <Textarea
                    id="event-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={10000}
                />
            </div>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            <DialogFooter>
                <Button type="submit" disabled={saving || !calendarId}>
                    {saving ? tPlan('creating') : tPlan('createEvent')}
                </Button>
            </DialogFooter>
        </form>
    );
}

export function GoogleCalendarEventDialog() {
    const { t: tPlan } = useTranslation('planning');

    const { createOpen, setCreateOpen } = useGoogleCalendar();
    const [saving, setSaving] = useState(false);
    return (
        <Dialog
            open={createOpen}
            onOpenChange={(open) => {
                if (!saving) setCreateOpen(open);
            }}
        >
            <DialogContent className="max-h-[90vh] overflow-y-auto" showCloseButton={!saving}>
                <DialogHeader>
                    <DialogTitle>{tPlan('newEvent')}</DialogTitle>
                </DialogHeader>
                {createOpen && <EventForm saving={saving} setSaving={setSaving} />}
            </DialogContent>
        </Dialog>
    );
}
