import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './popover';

export function ListFilterPopover({
    active,
    children,
    onReset,
}: {
    active: boolean;
    children: ReactNode;
    onReset: () => void;
}) {
    const { t } = useTranslation('common');
    return (
        <Popover>
            <PopoverTrigger
                render={<Button className="max-sm:ml-auto" size="sm" variant={active ? 'secondary' : 'ghost'} />}
            >
                <SlidersHorizontal /> {t('filter')}
            </PopoverTrigger>
            <PopoverContent align="end">
                <PopoverTitle>{t('filter')}</PopoverTitle>
                {children}
                <Button variant="outline" onClick={onReset}>
                    {t('resetFilters')}
                </Button>
            </PopoverContent>
        </Popover>
    );
}
