import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePropertyFormatters } from '@/components/views/table/usePropertyFormatters';
import { parseHistoricalDate } from '../historicalDate';

export function HistoricalDateEditor({
    value,
    onSave,
    onClose,
}: {
    value?: string | null;
    onSave: (value: string | null) => void;
    onClose: (save?: boolean) => void;
}) {
    const formats = usePropertyFormatters();
    const { t: tView } = useTranslation('collections');

    const initial = parseHistoricalDate(value);
    const [year, setYear] = useState(initial ? String(initial.year) : '');
    const [era, setEra] = useState<'bce' | 'ce'>(initial?.era ?? 'bce');
    const [approximate, setApproximate] = useState(initial?.approximate ?? false);
    const valid = /^\d+$/.test(year) && Number(year) >= 1 && Number(year) <= 9999;
    return (
        <Popover
            defaultOpen
            onOpenChange={(open, details) => {
                if (!open && details.reason === 'outside-press') {
                    details.cancel();
                    return;
                }
                if (!open) onClose(false);
            }}
        >
            <PopoverTrigger
                render={
                    <Button className="h-full w-full justify-start rounded-none border-0 font-normal" variant="ghost">
                        {formats.formatHistoricalDate(value) || tView('selectYear')}
                    </Button>
                }
            />
            <PopoverContent align="start">
                <div className="grid gap-2">
                    <Label htmlFor="historical-year">{tView('year')}</Label>
                    <Input
                        autoFocus
                        id="historical-year"
                        type="number"
                        min="1"
                        max="9999"
                        value={year}
                        onChange={(event) => setYear(event.target.value)}
                    />
                </div>
                <div className="grid gap-2">
                    <Label>{tView('era')}</Label>
                    <Select
                        value={era}
                        items={{ bce: tView('bce'), ce: tView('ce') }}
                        onValueChange={(next) => {
                            if (next === 'bce' || next === 'ce') setEra(next);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label={tView('era')}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="bce">{tView('bce')}</SelectItem>
                            <SelectItem value="ce">{tView('ce')}</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2">
                    <Checkbox
                        aria-label={tView('approximate')}
                        checked={approximate}
                        onCheckedChange={(checked) => setApproximate(checked === true)}
                    />
                    <span>{tView('approximate')}</span>
                </div>
                <Button
                    type="button"
                    size="sm"
                    disabled={!valid}
                    onClick={() => {
                        onSave(JSON.stringify({ year: Number(year), era, approximate }));
                        onClose();
                    }}
                >
                    {tView('save')}
                </Button>
                {initial && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            onSave(null);
                            onClose();
                        }}
                    >
                        {tView('clearDate')}
                    </Button>
                )}
            </PopoverContent>
        </Popover>
    );
}
