import { Combobox } from '@base-ui/react/combobox';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { PageSearchOption } from './PageSearch';

export type PageAddComboboxProps = {
    label: string;
    placeholder?: string;
    query: string;
    onQueryChange: (query: string) => void;
    options: PageSearchOption[];
    onSelect: (value: string) => void;
    message?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    maxLength?: number;
};

export function PageAddCombobox({
    label,
    placeholder,
    query,
    onQueryChange,
    options,
    onSelect,
    message,
    disabled = false,
    autoFocus = false,
    maxLength,
}: PageAddComboboxProps) {
    const { t } = useTranslation('common');
    return (
        <Combobox.Root
            items={message ? [] : options}
            filter={null}
            value={null}
            inputValue={query}
            disabled={disabled}
            onOpenChange={(open) => {
                if (!open) onQueryChange('');
            }}
            onInputValueChange={(next, details) => {
                if (
                    details.reason === 'input-change' ||
                    details.reason === 'input-clear' ||
                    details.reason === 'clear-press'
                )
                    onQueryChange(next);
            }}
            onValueChange={(option: PageSearchOption | null) => {
                if (!option) return;
                onSelect(option.value);
                onQueryChange('');
            }}
        >
            <div className="relative">
                <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
                />
                <Combobox.Input
                    aria-label={label}
                    placeholder={placeholder ?? t('search.placeholder')}
                    autoFocus={autoFocus}
                    maxLength={maxLength}
                    className="h-9 w-full min-w-0 rounded-md border border-input bg-transparent py-1 pr-3 pl-8 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                />
            </div>
            <Combobox.Portal>
                <Combobox.Positioner sideOffset={4} align="start" className="isolate z-50 w-(--anchor-width) min-w-56">
                    <Combobox.Popup className="max-h-72 overflow-y-auto rounded-md bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none">
                        <Combobox.Status className="px-2 py-2 text-sm text-muted-foreground empty:p-0">
                            {message}
                        </Combobox.Status>
                        <Combobox.Empty className="px-2 py-2 text-sm text-muted-foreground empty:p-0">
                            {!message && t('search.empty')}
                        </Combobox.Empty>
                        <Combobox.List>
                            {(option: PageSearchOption) => (
                                <Combobox.Item
                                    key={option.value}
                                    value={option}
                                    className="flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-muted data-highlighted:text-foreground"
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">{option.label || t('untitled')}</span>
                                        {option.detail && (
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {option.detail}
                                            </span>
                                        )}
                                    </span>
                                </Combobox.Item>
                            )}
                        </Combobox.List>
                    </Combobox.Popup>
                </Combobox.Positioner>
            </Combobox.Portal>
        </Combobox.Root>
    );
}
