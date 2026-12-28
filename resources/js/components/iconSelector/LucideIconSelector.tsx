import { icons } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Input } from '@/components/ui/input';
import { colorStyle } from '@/lib/color-palette';
import { type RecentLucideIcon, readRecentLucideIcons, rememberLucideIcon } from './recent-lucide-icons';

interface LucideIconSelectorProps {
    onSelect: (name: string, color: string | null) => void;
    currentIcon?: string | null;
    color?: string | null;
    onColorChange?: (color: string | null) => void;
}

const lucideIcons = Object.entries(icons);

export function LucideIconSelector({ onSelect, currentIcon, color, onColorChange }: LucideIconSelectorProps) {
    const { t } = useTranslation('common');
    const Current = currentIcon && Object.hasOwn(icons, currentIcon) ? icons[currentIcon as keyof typeof icons] : null;
    const [query, setQuery] = useState('');
    const recentContainer = useRef<HTMLDivElement>(null);
    const [visibleRecentCount, setVisibleRecentCount] = useState(0);
    const [recentIcons, setRecentIcons] = useState<RecentLucideIcon[]>(() => {
        try {
            return readRecentLucideIcons(window.localStorage);
        } catch {
            return [];
        }
    });
    // Documents and collections keep the chosen background when switching icons.
    const recent =
        currentIcon === undefined
            ? recentIcons
            : [...new Set(recentIcons.map(({ name }) => name))].map((name) => ({ name, color: color ?? null }));
    useEffect(() => {
        const container = recentContainer.current;
        if (!container) return;

        const observer = new ResizeObserver(([entry]) => {
            const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
            setVisibleRecentCount(Math.floor((entry.contentRect.width + rem * 0.5) / (rem * 3)));
        });
        observer.observe(container);
        return () => observer.disconnect();
    }, []);
    function selectIcon(name: string, selectedColor: string | null) {
        try {
            setRecentIcons(rememberLucideIcon(window.localStorage, { name, color: selectedColor }));
        } catch {
            // Selecting an icon must still work when browser storage is unavailable.
        }
        onSelect(name, selectedColor);
    }
    const matchingIcons = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();

        if (!normalizedQuery) {
            return lucideIcons;
        }

        return lucideIcons.filter(([name]) => name.toLowerCase().includes(normalizedQuery));
    }, [query]);

    return (
        <div className="grid gap-3">
            {onColorChange && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                    {Current && (
                        <span
                            className={`flex size-9 items-center justify-center rounded-lg ${color ? colorStyle(color).icon : ''}`}
                        >
                            <Current aria-hidden="true" className="size-6" />
                        </span>
                    )}
                    <span>{t('icon.background')}</span>
                    <ColorPicker label={t('icon.background')} value={color ?? null} onChange={onColorChange} />
                    {currentIcon && Current && (
                        <Button
                            type="button"
                            className="ml-auto"
                            size="sm"
                            variant="outline"
                            onClick={() => selectIcon(currentIcon, color ?? null)}
                        >
                            {t('icon.apply')}
                        </Button>
                    )}
                </div>
            )}
            <Input
                aria-label={t('icon.search')}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('icon.placeholder')}
                value={query}
            />
            <div ref={recentContainer} className={recent.length ? 'flex min-h-10 gap-2' : 'hidden'}>
                {recent
                    .filter(({ name }) => Object.hasOwn(icons, name))
                    .slice(0, visibleRecentCount)
                    .map(({ name, color: recentColor }) => {
                        const Icon = icons[name as keyof typeof icons];
                        if (!Icon) return null;
                        return (
                            <Button
                                aria-label={
                                    onColorChange && recentColor
                                        ? t('icon.recentWithColor', {
                                              name,
                                              color: t(colorStyle(recentColor).labelKey),
                                          })
                                        : t('icon.recent', { name })
                                }
                                key={`${name}:${recentColor ?? ''}`}
                                onClick={() => selectIcon(name, onColorChange ? recentColor : null)}
                                size="icon-lg"
                                title={name}
                                variant="outline"
                                className={onColorChange && recentColor ? colorStyle(recentColor).icon : undefined}
                            >
                                <Icon aria-hidden="true" />
                            </Button>
                        );
                    })}
            </div>
            <div className="grid max-h-96 grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-2 overflow-y-auto pr-1">
                {matchingIcons.map(([name, Icon]) => (
                    <Button
                        aria-label={t('icon.select', { name })}
                        key={name}
                        onClick={() => selectIcon(name, color ?? null)}
                        size="icon-lg"
                        title={name}
                        variant="outline"
                        className={color ? colorStyle(color).icon : undefined}
                    >
                        <Icon aria-hidden="true" />
                    </Button>
                ))}
            </div>
            {matchingIcons.length === 0 && <p className="text-sm text-muted-foreground">{t('icon.empty')}</p>}
        </div>
    );
}
