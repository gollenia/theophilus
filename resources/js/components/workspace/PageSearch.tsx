import type { ReactNode } from 'react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export type PageSearchOption = { value: string; label: string; detail?: string; searchText?: string };

export function PageSearch({
    options,
    onSelect,
    value,
    query,
    onQueryChange,
    remote = false,
    message,
    placeholder = 'Seiten suchen …',
    label = 'Seiten suchen',
    disabled = false,
    autoFocus = false,
    maxLength,
    children,
}: {
    options: PageSearchOption[];
    onSelect: (value: string) => void;
    value?: string | null;
    query?: string;
    onQueryChange?: (query: string) => void;
    remote?: boolean;
    message?: string;
    placeholder?: string;
    label?: string;
    disabled?: boolean;
    autoFocus?: boolean;
    maxLength?: number;
    children?: ReactNode;
}) {
    return (
        <Command shouldFilter={!remote}>
            <CommandInput
                aria-label={label}
                placeholder={placeholder}
                value={query}
                onValueChange={onQueryChange}
                disabled={disabled}
                autoFocus={autoFocus}
                maxLength={maxLength}
            />
            {children}
            <CommandList>
                {message ? (
                    <p className="px-3 py-4 text-center text-sm text-muted-foreground" role="status">
                        {message}
                    </p>
                ) : (
                    <>
                        <CommandEmpty>Keine Ergebnisse gefunden.</CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => (
                                <CommandItem
                                    key={option.value}
                                    value={option.value}
                                    keywords={[option.label, option.detail ?? '', option.searchText ?? '']}
                                    data-checked={option.value === value}
                                    onSelect={() => onSelect(option.value)}
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate">{option.label || 'Unbenannt'}</span>
                                        {option.detail && (
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {option.detail}
                                            </span>
                                        )}
                                    </span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </>
                )}
            </CommandList>
        </Command>
    );
}
