import { useEffect, useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import type { WeatherLocation, Widget } from '../../dashboardTypes';
import { locationLabel } from './weather';

type SearchResult = WeatherLocation & { id: number; admin1?: string };

export function WeatherSettings({
    widget,
    change,
}: {
    widget: Widget;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const id = useId();
    const settings = widget.weather ?? { mode: 'today' as const };
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [status, setStatus] = useState('');

    useEffect(() => {
        if (query.trim().length < 2) {
            setResults([]);
            setStatus('');
            return;
        }
        const abort = new AbortController();
        const timer = setTimeout(() => {
            const params = new URLSearchParams({ name: query.trim(), count: '8', language: 'de', format: 'json' });
            setStatus('Orte werden gesucht …');
            fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: abort.signal })
                .then((response) => {
                    if (!response.ok) throw new Error();
                    return response.json();
                })
                .then((data: { results?: SearchResult[] }) => {
                    const locations = (data.results ?? []).filter(
                        (item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude),
                    );
                    setResults(locations);
                    setStatus(locations.length ? '' : 'Keine Orte gefunden.');
                })
                .catch(() => {
                    if (!abort.signal.aborted) {
                        setResults([]);
                        setStatus('Die Stadtsuche ist gerade nicht erreichbar.');
                    }
                });
        }, 350);
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    }, [query]);

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <label htmlFor={id} className="text-sm font-medium">
                    Stadt suchen
                </label>
                {settings.location && (
                    <p className="text-sm text-muted-foreground">Gewählt: {locationLabel(settings.location)}</p>
                )}
                <Input
                    id={id}
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setResults([]);
                        setStatus('');
                    }}
                    placeholder="Stadt eingeben …"
                    autoComplete="off"
                />
                {status && (
                    <p role="status" className="text-xs text-muted-foreground">
                        {status}
                    </p>
                )}
                {results.length > 0 && (
                    <div className="max-h-48 overflow-y-auto rounded-md border">
                        {results.map((result) => (
                            <button
                                key={result.id}
                                type="button"
                                className="block w-full px-3 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent"
                                onClick={() => {
                                    change(widget.id, {
                                        weather: {
                                            ...settings,
                                            location: {
                                                name: result.name,
                                                latitude: result.latitude,
                                                longitude: result.longitude,
                                                region: result.admin1,
                                                country: result.country,
                                            },
                                        },
                                    });
                                    setQuery('');
                                    setResults([]);
                                }}
                            >
                                {locationLabel({ ...result, region: result.admin1 })}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            <div className="space-y-2">
                <p className="text-sm font-medium">Anzeige</p>
                <WidgetSelect
                    label="Wetteranzeige"
                    value={settings.mode}
                    options={[
                        { value: 'today', label: 'Heute' },
                        { value: 'forecast', label: '5-Tage-Vorschau' },
                    ]}
                    onChange={(value) =>
                        change(widget.id, {
                            weather: { ...settings, mode: value === 'forecast' ? 'forecast' : 'today' },
                        })
                    }
                />
            </div>
        </div>
    );
}
