import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { search as searchLocations } from '@/routes/locations';
import type { PropertyValue } from '../types';

export function LocationEditor({
    workspace,
    value,
    onSave,
    onClose,
}: {
    workspace: { slug: string };
    value: PropertyValue | undefined;
    onSave: (location: import('../types').LocationValue | null) => void;
    onClose: () => void;
}) {
    const [latitude, setLatitude] = useState(value?.latitude?.toString() ?? '');
    const [longitude, setLongitude] = useState(value?.longitude?.toString() ?? '');
    const [label, setLabel] = useState(value?.value_text ?? '');
    const validCoordinates =
        latitude.trim() !== '' &&
        longitude.trim() !== '' &&
        Number.isFinite(Number(latitude)) &&
        Number.isFinite(Number(longitude)) &&
        Number(latitude) >= -90 &&
        Number(latitude) <= 90 &&
        Number(longitude) >= -180 &&
        Number(longitude) <= 180;
    const [query, setQuery] = useState('');
    const nextResultId = useRef(0);
    const [results, setResults] = useState<(import('../types').LocationValue & { resultId: number })[]>([]);
    const [error, setError] = useState('');
    const [pending, setPending] = useState(false);
    const [searched, setSearched] = useState(false);
    async function search(): Promise<void> {
        if (query.trim().length < 2 || pending) return;
        setPending(true);
        setError('');
        try {
            const response = await fetch(searchLocations.url(workspace, { query: { q: query.trim() } }), {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) throw new Error();
            const data = await response.json();
            setResults(
                data.data.map((result: import('../types').LocationValue) => ({
                    ...result,
                    resultId: nextResultId.current++,
                })),
            );
            setSearched(true);
        } catch {
            setError('Die Ortssuche ist momentan nicht verfügbar. Bitte versuche es erneut.');
        } finally {
            setPending(false);
        }
    }
    return (
        <Popover
            defaultOpen
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <PopoverTrigger render={<Button variant="ghost">Ort wählen</Button>} />
            <PopoverContent align="start" className="space-y-2">
                <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void search();
                    }}
                >
                    <Input
                        autoFocus
                        placeholder="Ort oder Adresse"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    <Button disabled={pending || query.trim().length < 2} type="submit">
                        Suchen
                    </Button>
                </form>
                <div className="max-h-48 overflow-auto">
                    {results.map((result) => (
                        <Button
                            className="h-auto w-full justify-start whitespace-normal text-left"
                            variant="ghost"
                            key={result.resultId}
                            onClick={() => {
                                onSave({ label: result.label, latitude: result.latitude, longitude: result.longitude });
                                onClose();
                            }}
                        >
                            {result.label}
                        </Button>
                    ))}
                </div>
                {searched && results.length === 0 && <p>Keine Orte gefunden.</p>}
                {error && <p role="alert">{error}</p>}
                <div className="grid gap-2 border-t pt-2">
                    <p className="text-sm font-medium">Koordinaten manuell eingeben</p>
                    <Input
                        aria-label="Name des Ortes (optional)"
                        placeholder="Name (optional)"
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                    />
                    <div className="flex gap-2">
                        <Input
                            aria-label="Breitengrad"
                            type="number"
                            min={-90}
                            max={90}
                            step="any"
                            placeholder="Breitengrad"
                            value={latitude}
                            onChange={(event) => setLatitude(event.target.value)}
                        />
                        <Input
                            aria-label="Längengrad"
                            type="number"
                            min={-180}
                            max={180}
                            step="any"
                            placeholder="Längengrad"
                            value={longitude}
                            onChange={(event) => setLongitude(event.target.value)}
                        />
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        disabled={!validCoordinates}
                        onClick={() => {
                            onSave({
                                label: label.trim() || `${latitude}, ${longitude}`,
                                latitude: Number(latitude),
                                longitude: Number(longitude),
                            });
                            onClose();
                        }}
                    >
                        Koordinaten speichern
                    </Button>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        onSave(null);
                        onClose();
                    }}
                >
                    Ort entfernen
                </Button>
                <p className="text-xs text-muted-foreground">
                    Suche:{' '}
                    <a
                        className="underline"
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noreferrer"
                    >
                        © OpenStreetMap-Mitwirkende
                    </a>{' '}
                    / Nominatim
                </p>
            </PopoverContent>
        </Popover>
    );
}
