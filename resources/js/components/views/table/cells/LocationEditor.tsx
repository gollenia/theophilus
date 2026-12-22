import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    const { t: tView } = useTranslation('collections');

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
            setError(tView('locationSearchFailed'));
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
            <PopoverTrigger render={<Button variant="ghost">{tView('choosePlace')}</Button>} />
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
                        placeholder={tView('address')}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    <Button disabled={pending || query.trim().length < 2} type="submit">
                        {tView('search')}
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
                {searched && results.length === 0 && <p>{tView('noLocations')}</p>}
                {error && <p role="alert">{error}</p>}
                <div className="grid gap-2 border-t pt-2">
                    <p className="text-sm font-medium">{tView('manualLocation')}</p>
                    <Input
                        aria-label={tView('locationName')}
                        placeholder={tView('optionalName')}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                    />
                    <div className="flex gap-2">
                        <Input
                            aria-label={tView('latitude')}
                            type="number"
                            min={-90}
                            max={90}
                            step="any"
                            placeholder={tView('latitude')}
                            value={latitude}
                            onChange={(event) => setLatitude(event.target.value)}
                        />
                        <Input
                            aria-label={tView('longitude')}
                            type="number"
                            min={-180}
                            max={180}
                            step="any"
                            placeholder={tView('longitude')}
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
                        {tView('saveCoordinates')}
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
                    {tView('removeLocation')}
                </Button>
                <p className="text-xs text-muted-foreground">
                    {tView('searchLabel')}{' '}
                    <a
                        className="underline"
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noreferrer"
                    >
                        {tView('attribution')}
                    </a>{' '}
                    / Nominatim
                </p>
            </PopoverContent>
        </Popover>
    );
}
