import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchPageFilter } from './SearchPageFilter';
import type { SearchFilters } from './searchTypes';
import type { WorkspaceSummary } from './types';

function localDate(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function SearchFiltersBar({
    filters,
    onChange,
    workspaces,
}: {
    filters: SearchFilters;
    onChange: (filters: SearchFilters) => void;
    workspaces: WorkspaceSummary[];
}) {
    function preset(days: number) {
        const end = new Date();
        const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days + 1);
        onChange({ ...filters, dateFrom: localDate(start), dateTo: localDate(end) });
    }
    return (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
            <Select
                value={filters.workspace}
                onValueChange={(value) => onChange({ ...filters, workspace: value ?? 'all', parent: null })}
            >
                <SelectTrigger size="sm" aria-label="Workspace auswählen">
                    <SelectValue>
                        {filters.workspace === 'all'
                            ? 'Alle Workspaces'
                            : (workspaces.find((item) => String(item.id) === filters.workspace)?.name ?? 'Workspace')}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Alle Workspaces</SelectItem>
                    {workspaces.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                            {item.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <SearchPageFilter filters={filters} onChange={onChange} />
            <Popover>
                <PopoverTrigger render={<Button type="button" size="sm" variant="outline" />}>
                    <CalendarDays />
                    {filters.dateFrom || filters.dateTo ? 'Datum aktiv' : 'Datum'}
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 space-y-3">
                    <Select
                        value={filters.dateField}
                        onValueChange={(value) => {
                            if (value === 'created' || value === 'edited') onChange({ ...filters, dateField: value });
                        }}
                    >
                        <SelectTrigger aria-label="Datumstyp">
                            <SelectValue>
                                {filters.dateField === 'edited' ? 'Zuletzt bearbeitet' : 'Erstellt'}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="edited">Zuletzt bearbeitet</SelectItem>
                            <SelectItem value="created">Erstellt</SelectItem>
                        </SelectContent>
                    </Select>
                    <div className="flex flex-wrap gap-1">
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(1)}>
                            Heute
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(7)}>
                            7 Tage
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(30)}>
                            30 Tage
                        </Button>
                    </div>
                    <Label>
                        Von
                        <Input
                            type="date"
                            value={filters.dateFrom}
                            max={filters.dateTo || undefined}
                            onChange={(event) => onChange({ ...filters, dateFrom: event.target.value })}
                        />
                    </Label>
                    <Label>
                        Bis
                        <Input
                            type="date"
                            value={filters.dateTo}
                            min={filters.dateFrom || undefined}
                            onChange={(event) => onChange({ ...filters, dateTo: event.target.value })}
                        />
                    </Label>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onChange({ ...filters, dateFrom: '', dateTo: '' })}
                    >
                        Datum zurücksetzen
                    </Button>
                </PopoverContent>
            </Popover>
            <Label className="cursor-pointer text-sm font-normal">
                <Checkbox
                    checked={filters.titleOnly}
                    onCheckedChange={(checked) => onChange({ ...filters, titleOnly: checked === true })}
                />
                Nur Titel durchsuchen
            </Label>
        </div>
    );
}
