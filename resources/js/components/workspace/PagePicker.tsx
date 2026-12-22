import { ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PageAddCombobox, type PageAddComboboxProps } from './PageAddCombobox';
import { PageSearch, type PageSearchOption } from './PageSearch';

type ReplaceProps = {
    mode?: 'replace';
    label: string;
    value: string | null;
    options: PageSearchOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
    placeholder?: string;
    searchPlaceholder?: string;
    id?: string;
};

export function PagePicker(props: ReplaceProps | ({ mode: 'add' } & PageAddComboboxProps)) {
    if (props.mode === 'add') return <PageAddCombobox {...props} />;
    return <ReplacePagePicker {...props} />;
}

function ReplacePagePicker({
    label,
    value,
    options,
    onChange,
    disabled = false,
    placeholder,
    searchPlaceholder,
    id,
}: ReplaceProps) {
    const { t } = useTranslation('common');
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    function changeOpen(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen) setQuery('');
    }
    return (
        <Popover open={open} onOpenChange={changeOpen}>
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-label={label}
                        aria-expanded={open}
                        disabled={disabled}
                        className="w-full justify-between font-normal"
                    >
                        <span className="min-w-0 truncate">
                            {options.find((option) => option.value === value)?.label || (placeholder ?? t('select'))}
                        </span>
                        <ChevronsUpDown className="size-4 text-muted-foreground" />
                    </Button>
                }
            />
            <PopoverContent align="start" className="w-(--anchor-width) min-w-56 gap-0 p-0">
                <PageSearch
                    key={open ? 'open' : 'closed'}
                    options={options}
                    value={value}
                    query={query}
                    onQueryChange={setQuery}
                    label={searchPlaceholder}
                    placeholder={searchPlaceholder}
                    onSelect={(next) => {
                        onChange(next);
                        changeOpen(false);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}
