import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

export type PageSearchOption = {
    value: string;
    label: string;
    detail?: string;
    searchText?: string;
    icon?: ReactNode;
    display?: ReactNode;
};

export function PageSearch({
    options,
    onSelect,
    value,
    query,
    onQueryChange,
    remote = false,
    message,
    placeholder,
    label,
    disabled = false,
    autoFocus = false,
    maxLength,
    preview,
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
    preview?: (value: string) => ReactNode;
    children?: ReactNode;
}) {
    const { t } = useTranslation('common');
    const [activeResult, setActiveResult] = useState('');

    return (
        <Command
            shouldFilter={!remote}
            value={activeResult}
            onValueChange={setActiveResult}
            className={
                preview ? '[&_[data-slot=command-input-wrapper]]:p-3 [&_[data-slot=input-group]]:h-12!' : undefined
            }
        >
            <CommandInput
                aria-label={label ?? t('search.pages')}
                placeholder={placeholder ?? t('search.placeholder')}
                value={query}
                onValueChange={onQueryChange}
                disabled={disabled}
                autoFocus={autoFocus}
                maxLength={maxLength}
                onKeyDown={(event) => {
                    if (event.key === 'Home' || event.key === 'End') {
                        event.stopPropagation();
                        return;
                    }
                    if (
                        !['Tab', 'PageUp', 'PageDown'].includes(event.key) ||
                        event.altKey ||
                        event.ctrlKey ||
                        event.metaKey
                    )
                        return;

                    const command = event.currentTarget.closest('[cmdk-root]');
                    const items = Array.from(
                        command?.querySelectorAll<HTMLElement>('[cmdk-item]:not([aria-disabled="true"])') ?? [],
                    );
                    if (items.length === 0) return;

                    const current = items.findIndex((item) => item.getAttribute('data-selected') === 'true');
                    const delta = event.key === 'Tab' ? (event.shiftKey ? -1 : 1) : event.key === 'PageDown' ? 5 : -5;
                    const next = current === -1 ? (delta > 0 ? 0 : items.length - 1) : current + delta;
                    if (event.key === 'Tab' && (next < 0 || next >= items.length)) return;

                    const item = items[Math.max(0, Math.min(next, items.length - 1))];
                    const selected = item.getAttribute('data-value');
                    if (selected === null) return;
                    event.preventDefault();
                    event.stopPropagation();
                    setActiveResult(selected);
                    item.scrollIntoView({ block: 'nearest' });
                }}
            />
            {children}
            <div className={preview ? 'grid min-h-0 flex-1 md:grid-cols-2' : undefined}>
                <CommandList className={preview ? 'max-h-[55vh] min-h-48' : undefined}>
                    {message ? (
                        <p className="px-3 py-4 text-center text-sm text-muted-foreground" role="status">
                            {message}
                        </p>
                    ) : (
                        <>
                            <CommandEmpty>{t('search.empty')}</CommandEmpty>
                            <CommandGroup>
                                {options.map((option) => (
                                    <CommandItem
                                        key={option.value}
                                        value={option.value}
                                        keywords={[option.label, option.detail ?? '', option.searchText ?? '']}
                                        data-checked={option.value === value}
                                        onSelect={() => onSelect(option.value)}
                                    >
                                        {option.icon}
                                        <span className="min-w-0 flex-1">
                                            {option.display ?? (
                                                <span className="block truncate">{option.label || t('untitled')}</span>
                                            )}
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
                {preview && (
                    <div className="hidden min-w-0 overflow-y-auto border-l border-neutral-300 md:block dark:border-neutral-700">
                        {preview(activeResult)}
                    </div>
                )}
            </div>
        </Command>
    );
}
