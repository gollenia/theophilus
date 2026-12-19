import { useEffect, useId, useRef, useState } from 'react';
import type { GoogleCalendarInfo } from '@/components/calendar/GoogleCalendarContext';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { GoogleCalendarView } from '@/components/calendar/GoogleCalendarView';
import type { GoogleEvent } from '@/components/calendar/googleCalendarEvents';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { reference } from '@/routes/google-calendar/countdown';
import type { DashboardCollection, DashboardTable } from '../../DashboardWidgetContent';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import type { Widget } from '../../dashboardTypes';

export function CountdownSettings({
    widget,
    collections,
    tables,
    change,
}: {
    widget: Widget;
    collections: DashboardCollection[];
    tables: Record<string, DashboardTable>;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const { connected, calendars, loading, error: calendarError } = useGoogleCalendar();
    const manualId = useId();
    const [open, setOpen] = useState(false);
    const [entryOpen, setEntryOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    const config = widget.countdown ?? { source: 'collection' as const };
    const collection = collections.find((item) => item.id === widget.collection_id);
    const properties = collection?.properties.filter((item) => item.type === 'date') ?? [];
    const entries = tables[String(widget.collection_id)]?.entries ?? [];
    const selected = entries.find((entry) => entry.id === config.entry_id);
    const update = (patch: Partial<NonNullable<Widget['countdown']>>) =>
        change(widget.id, { countdown: { ...config, ...patch } });
    async function chooseEvent(event: GoogleEvent, calendar: GoogleCalendarInfo) {
        const controller = new AbortController();
        request.current?.abort();
        request.current = controller;
        setPending(true);
        setError('');
        try {
            const response = await fetch(reference.url(), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({ calendar_id: calendar.id, event_id: event.id }),
                signal: controller.signal,
            });
            if (!response.ok) throw new Error();
            const result: { reference: string } = await response.json();
            if (controller.signal.aborted) return;
            change(widget.id, { collection_id: null, countdown: { source: 'google', reference: result.reference } });
            setOpen(false);
        } catch {
            if (!controller.signal.aborted) setError('Der Termin konnte nicht ausgewählt werden.');
        } finally {
            if (!controller.signal.aborted) setPending(false);
        }
    }
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 text-sm">
                <span>Quelle</span>
                <WidgetSelect
                    label="Countdown-Quelle"
                    value={config.source}
                    options={[
                        { value: 'collection', label: 'Sammlung' },
                        { value: 'google', label: 'Google Kalender' },
                        { value: 'manual', label: 'Datum eingeben' },
                    ]}
                    onChange={(source) =>
                        change(widget.id, {
                            collection_id: null,
                            countdown: { source: source as 'collection' | 'google' | 'manual' },
                        })
                    }
                />
            </div>
            {config.source === 'collection' && (
                <>
                    <div className="flex flex-col gap-1 text-sm">
                        <span>Sammlung</span>
                        <WidgetSelect
                            label="Sammlung auswählen"
                            value={String(widget.collection_id ?? '')}
                            options={collections.map((item) => ({
                                value: String(item.id),
                                label: item.workspace ? `${item.workspace.name} · ${item.name}` : item.name,
                            }))}
                            onChange={(value) =>
                                change(widget.id, { collection_id: Number(value), countdown: { source: 'collection' } })
                            }
                        />
                    </div>
                    {collection && (
                        <div className="flex flex-col gap-1 text-sm">
                            <span>Datumseigenschaft</span>
                            <WidgetSelect
                                label="Datumseigenschaft auswählen"
                                value={String(config.property_id ?? '')}
                                options={properties.map((item) => ({ value: String(item.id), label: item.name }))}
                                onChange={(value) => update({ property_id: Number(value) })}
                            />
                            {properties.length === 0 && (
                                <p className="text-muted-foreground">Diese Sammlung hat keine Datumseigenschaft.</p>
                            )}
                        </div>
                    )}
                    {collection && config.property_id && (
                        <div className="flex flex-col gap-1 text-sm">
                            <span>Seite</span>
                            <Popover open={entryOpen} onOpenChange={setEntryOpen}>
                                <PopoverTrigger
                                    render={<Button type="button" variant="outline" className="w-full justify-start" />}
                                >
                                    {selected
                                        ? selected.title || 'Unbenannt'
                                        : config.entry_id
                                          ? 'Seite nicht verfügbar'
                                          : 'Nächster Termin (automatisch)'}
                                </PopoverTrigger>
                                <PopoverContent className="w-72 p-0" align="start">
                                    <Command>
                                        <CommandInput placeholder="Seite suchen …" />
                                        <CommandList>
                                            <CommandEmpty>Keine Seite gefunden.</CommandEmpty>
                                            <CommandGroup>
                                                <CommandItem
                                                    value="Nächster Termin automatisch"
                                                    onSelect={() => {
                                                        update({ entry_id: null });
                                                        setEntryOpen(false);
                                                    }}
                                                >
                                                    Nächster Termin (automatisch)
                                                </CommandItem>
                                                {entries.map((entry) => (
                                                    <CommandItem
                                                        key={entry.id}
                                                        value={`${entry.title} ${entry.id}`}
                                                        onSelect={() => {
                                                            update({ entry_id: entry.id });
                                                            setEntryOpen(false);
                                                        }}
                                                    >
                                                        {entry.title || 'Unbenannt'}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                            {!tables[String(widget.collection_id)] && (
                                <p className="text-muted-foreground">Sammlung wird geladen …</p>
                            )}
                        </div>
                    )}
                </>
            )}
            {config.source === 'manual' && (
                <label htmlFor={manualId} className="flex flex-col gap-1 text-sm">
                    Datum und Uhrzeit
                    <Input
                        id={manualId}
                        type="datetime-local"
                        value={
                            config.target_at
                                ? new Date(
                                      new Date(config.target_at).getTime() -
                                          new Date(config.target_at).getTimezoneOffset() * 60000,
                                  )
                                      .toISOString()
                                      .slice(0, 16)
                                : ''
                        }
                        onChange={(event) =>
                            update({
                                target_at:
                                    event.target.value && Number.isFinite(new Date(event.target.value).getTime())
                                        ? new Date(event.target.value).toISOString()
                                        : null,
                            })
                        }
                    />
                </label>
            )}
            {config.source === 'google' && (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setOpen(true);
                            setError('');
                        }}
                        disabled={!connected}
                    >
                        {config.reference ? 'Termin ändern' : 'Termin auswählen'}
                    </Button>
                    {!connected && (
                        <p className="text-sm text-muted-foreground">Verbinde zuerst deinen Google-Kalender.</p>
                    )}
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            if (!next) {
                                request.current?.abort();
                                setPending(false);
                            }
                            setOpen(next);
                        }}
                    >
                        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                            <DialogHeader>
                                <DialogTitle>Termin auswählen</DialogTitle>
                                <DialogDescription>Wähle einen Termin im Kalender aus.</DialogDescription>
                            </DialogHeader>
                            {loading && !calendars.length ? (
                                <p>Kalender werden geladen …</p>
                            ) : calendarError ? (
                                <p role="alert">{calendarError}</p>
                            ) : calendars.length ? (
                                <GoogleCalendarView
                                    calendars={calendars}
                                    onSelectEvent={(event, calendar) => {
                                        if (!pending) void chooseEvent(event, calendar);
                                    }}
                                />
                            ) : (
                                <p>Keine Kalender vorhanden.</p>
                            )}
                            {error && (
                                <p role="alert" className="text-sm text-destructive">
                                    {error}
                                </p>
                            )}
                            {pending && <p className="text-sm text-muted-foreground">Termin wird ausgewählt …</p>}
                        </DialogContent>
                    </Dialog>
                </>
            )}
        </div>
    );
}
