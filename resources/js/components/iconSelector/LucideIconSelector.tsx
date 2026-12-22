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
    color?: string | null;
    onColorChange?: (color: string | null) => void;
}

const lucideIcons = Object.entries(icons);

export function LucideIconSelector({ onSelect, color, onColorChange }: LucideIconSelectorProps) {
    const { t } = useTranslation('common');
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
            <div className="flex items-center gap-3">
                <Input
                    aria-label={t('icon.search')}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('icon.placeholder')}
                    value={query}
                />
                {onColorChange && (
                    <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                        <span>{t('icon.color')}</span>
                        <ColorPicker label={t('icon.iconColor')} value={color ?? null} onChange={onColorChange} />
                    </div>
                )}
            </div>
            <div ref={recentContainer} className={recentIcons.length ? 'flex min-h-10 gap-2' : 'hidden'}>
                {recentIcons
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
            <div className="grid max-h-96 grid-cols-6 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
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
