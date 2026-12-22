import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SearchPageFilter } from './SearchPageFilter';
import type { SearchFilters } from './searchTypes';
import type { WorkspaceSummary } from './types';
import { WorkspaceSelect } from './WorkspaceSelect';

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
    const { t } = useTranslation('workspace');
    function preset(days: number) {
        const end = new Date();
        const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days + 1);
        onChange({ ...filters, dateFrom: localDate(start), dateTo: localDate(end) });
    }
    return (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
            <WorkspaceSelect
                workspaces={workspaces}
                size="sm"
                className="max-w-full"
                includeAll
                value={filters.workspace}
                onChange={(workspace) => onChange({ ...filters, workspace, parent: null })}
            />
            <SearchPageFilter filters={filters} onChange={onChange} />
            <Popover>
                <PopoverTrigger render={<Button type="button" size="sm" variant="outline" />}>
                    <CalendarDays />
                    {filters.dateFrom || filters.dateTo ? t('search.active') : t('search.date')}
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 space-y-3">
                    <Select
                        value={filters.dateField}
                        onValueChange={(value) => {
                            if (value === 'created' || value === 'edited') onChange({ ...filters, dateField: value });
                        }}
                    >
                        <SelectTrigger aria-label={t('search.dateType')}>
                            <SelectValue>
                                {filters.dateField === 'edited' ? t('search.edited') : t('search.created')}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="edited">{t('search.edited')}</SelectItem>
                            <SelectItem value="created">{t('search.created')}</SelectItem>
                        </SelectContent>
                    </Select>
                    <div className="flex flex-wrap gap-1">
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(1)}>
                            {t('search.today')}
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(7)}>
                            {t('search.days', { count: 7 })}
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => preset(30)}>
                            {t('search.days', { count: 30 })}
                        </Button>
                    </div>
                    <Label>
                        {t('search.from')}
                        <Input
                            type="date"
                            value={filters.dateFrom}
                            max={filters.dateTo || undefined}
                            onChange={(event) => onChange({ ...filters, dateFrom: event.target.value })}
                        />
                    </Label>
                    <Label>
                        {t('search.to')}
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
                        {t('search.clearDate')}
                    </Button>
                </PopoverContent>
            </Popover>
            <Label className="cursor-pointer text-sm font-normal">
                <Checkbox
                    checked={filters.titleOnly}
                    onCheckedChange={(checked) => onChange({ ...filters, titleOnly: checked === true })}
                />
                {t('search.titleOnly')}
            </Label>
        </div>
    );
}
