import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './popover';

export function ListFilterPopover({
    compact = false,
    active,
    children,
    onReset,
}: {
    compact?: boolean;
    active: boolean;
    children: ReactNode;
    onReset: () => void;
}) {
    const { t } = useTranslation('common');
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        aria-label={t('filter')}
                        className={compact ? 'size-11 p-0 [&_svg]:size-5' : 'max-sm:ml-auto'}
                        size="sm"
                        variant={active ? 'secondary' : 'ghost'}
                    />
                }
            >
                <SlidersHorizontal /> {!compact && t('filter')}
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
