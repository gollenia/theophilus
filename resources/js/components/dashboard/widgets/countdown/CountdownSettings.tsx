import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tDash } = useTranslation('dashboard');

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
            if (!controller.signal.aborted) setError(tDash('eventError'));
        } finally {
            if (!controller.signal.aborted) setPending(false);
        }
    }
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 text-sm">
                <span>{tDash('countdownSource')}</span>
                <WidgetSelect
                    label={tDash('countdownLabel')}
                    value={config.source}
                    options={[
                        { value: 'collection', label: tDash('collection') },
                        { value: 'google', label: tDash('googleCalendar') },
                        { value: 'manual', label: tDash('manualDate') },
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
                        <span>{tDash('collection')}</span>
                        <WidgetSelect
                            label={tDash('chooseCollection')}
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
                            <span>{tDash('dateProperty')}</span>
                            <WidgetSelect
                                label={tDash('chooseDateProperty')}
                                value={String(config.property_id ?? '')}
                                options={properties.map((item) => ({ value: String(item.id), label: item.name }))}
                                onChange={(value) => update({ property_id: Number(value) })}
                            />
                            {properties.length === 0 && <p className="text-muted-foreground">{tDash('noDate')}</p>}
                        </div>
                    )}
                    {collection && config.property_id && (
                        <div className="flex flex-col gap-1 text-sm">
                            <span>{tDash('page')}</span>
                            <Popover open={entryOpen} onOpenChange={setEntryOpen}>
                                <PopoverTrigger
                                    render={<Button type="button" variant="outline" className="w-full justify-start" />}
                                >
                                    {selected
                                        ? selected.title || tDash('untitled')
                                        : config.entry_id
                                          ? tDash('pageMissing')
                                          : tDash('autoEvent')}
                                </PopoverTrigger>
                                <PopoverContent className="w-72 p-0" align="start">
                                    <Command>
                                        <CommandInput placeholder={tDash('searchPage')} />
                                        <CommandList>
                                            <CommandEmpty>{tDash('noPage')}</CommandEmpty>
                                            <CommandGroup>
                                                <CommandItem
                                                    value={tDash('automaticEvent')}
                                                    onSelect={() => {
                                                        update({ entry_id: null });
                                                        setEntryOpen(false);
                                                    }}
                                                >
                                                    {tDash('autoEvent')}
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
                                                        {entry.title || tDash('untitled')}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                            {!tables[String(widget.collection_id)] && (
                                <p className="text-muted-foreground">{tDash('loadingCollection')}</p>
                            )}
                        </div>
                    )}
                </>
            )}
            {config.source === 'manual' && (
                <label htmlFor={manualId} className="flex flex-col gap-1 text-sm">
                    {tDash('dateTime')}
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
                        {config.reference ? tDash('changeEvent') : tDash('chooseEvent')}
                    </Button>
                    {!connected && <p className="text-sm text-muted-foreground">{tDash('connectFirst')}</p>}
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
                                <DialogTitle>{tDash('chooseEvent')}</DialogTitle>
                                <DialogDescription>{tDash('pickEvent')}</DialogDescription>
                            </DialogHeader>
                            {loading && !calendars.length ? (
                                <p>{tDash('loadingCalendars')}</p>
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
                                <p>{tDash('noCalendars')}</p>
                            )}
                            {error && (
                                <p role="alert" className="text-sm text-destructive">
                                    {error}
                                </p>
                            )}
                            {pending && <p className="text-sm text-muted-foreground">{tDash('selectingEvent')}</p>}
                        </DialogContent>
                    </Dialog>
                </>
            )}
        </div>
    );
}
