import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function CollectionTitleSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const { t: tView } = useTranslation('collections');

    const [open, setOpen] = useState(Boolean(value));
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) inputRef.current?.focus();
    }, [open]);

    return (
        <div className="flex items-center">
            <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                title={tView('searchTitle')}
                aria-label={tView('searchTitle')}
                aria-expanded={open}
                onClick={() => (open ? inputRef.current?.focus() : setOpen(true))}
            >
                <Search />
            </Button>
            <div
                className={`flex items-center overflow-hidden transition-[width] duration-200 motion-reduce:transition-none ${open ? 'w-48' : 'w-0'}`}
            >
                <Input
                    ref={inputRef}
                    type="text"
                    aria-label={tView('searchTitle')}
                    placeholder={tView('searchPlaceholder')}
                    value={value}
                    tabIndex={open ? 0 : -1}
                    onChange={(event) => onChange(event.target.value)}
                    onBlur={() => {
                        if (!value) setOpen(false);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            onChange('');
                            setOpen(false);
                        }
                    }}
                    className="h-8 min-w-0"
                />
                {value && (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={tView('clearSearch')}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            onChange('');
                            inputRef.current?.focus();
                        }}
                    >
                        <X />
                    </Button>
                )}
            </div>
        </div>
    );
}
