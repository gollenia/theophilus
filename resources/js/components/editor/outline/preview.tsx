import { ChevronRight } from 'lucide-react';
import type { TElement } from 'platejs';
import { type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TreeView } from '@/components/ui/tree/TreeView';
import { workspaceColor } from '@/lib/color-palette';
import { OutlineDiagram } from './diagram';
import { markerIcon } from './extensions';
import { branches, type Entry, levelColor, parseOutline, type Surface, settings, surfaces } from './model';

export function OutlinePreview({ element }: { element: TElement }) {
    const { t } = useTranslation('editor');
    const entries = useMemo(() => parseOutline(element.source), [element.source]);
    const options = settings(element.outline);
    const { layout, grouping } = options;
    const items = useMemo(
        () =>
            layout === 'tree' || layout === 'diagram'
                ? branches(entries, grouping, (level) => t('outlineLevel', { level }))
                : [],
        [entries, layout, grouping, t],
    );
    const gap = { normal: 14, compact: 6, roomy: 22 }[options.spacing];
    const indent = { small: 16, medium: 26, large: 38 }[options.indentation];
    if (!entries.length) return <div className="text-sm text-muted-foreground">{t('outlineHint')}</div>;
    function color(level: number) {
        return workspaceColor(levelColor(options, level));
    }
    function row(entry: Entry) {
        const Icon = markerIcon(entry.marker);
        const sub = entry.subtitle && (
            <span className="block text-[0.86em] font-normal text-muted-foreground">{entry.subtitle}</span>
        );
        return (
            <span className="flex min-w-0 flex-1 items-start gap-2 text-start leading-snug wrap-anywhere">
                {entry.marker && (
                    <span
                        className="max-w-[35%] min-w-[1.5em] shrink-0 font-semibold text-(--marker) dark:text-(--marker-dark)"
                        style={
                            {
                                '--marker': `color-mix(in srgb, ${color(entry.level)} 66%, black)`,
                                '--marker-dark': `color-mix(in srgb, ${color(entry.level)} 75%, white)`,
                            } as React.CSSProperties
                        }
                    >
                        {Icon ? <Icon className="mt-0.5 size-[1.2em]" aria-label={entry.marker} /> : entry.marker}
                    </span>
                )}
                <span className="min-w-0">
                    {options.position === 'above' && sub}
                    <span className={options.weight === 'bold' ? 'font-semibold' : 'font-normal'}>{entry.title}</span>
                    {options.position === 'below' && sub}
                </span>
            </span>
        );
    }
    function surface(item: Entry | Surface): ReactNode {
        if (!('items' in item)) return <div key={item.id}>{row(item)}</div>;
        return (
            <div
                key={item.id}
                className="grid min-w-0 rounded-xl"
                style={{
                    gap,
                    paddingBlock: gap,
                    paddingInline: `min(${indent / 2}px, 4%)`,
                    backgroundColor: `color-mix(in srgb, ${color(item.level)} 10%, var(--background))`,
                }}
            >
                {item.items.map(surface)}
            </div>
        );
    }
    if (layout === 'concentric')
        return (
            <div className="grid" style={{ gap }}>
                {surfaces(entries).map(surface)}
            </div>
        );
    if (layout === 'diagram') return <OutlineDiagram items={items} render={row} options={options} gap={gap} />;
    if (layout === 'tree')
        return (
            <TreeView
                key={grouping + entries.map((e) => e.level).join(',')}
                items={items}
                defaultExpandAll
                aria-label={t('outlineBlock')}
                selectionMode="none"
                indentationWidth={indent}
                guideLineOffset={11}
                showGuideLines={options.lines}
                className="**:data-[slot=tree-guide-line]:bg-neutral-300 dark:**:data-[slot=tree-guide-line]:bg-neutral-700"
                renderNode={({ node, depth, hasChildren, isExpanded, toggle, isFocused }) => {
                    const style = { marginInlineStart: depth * indent, paddingBlock: gap / 2 };
                    return hasChildren ? (
                        <button
                            type="button"
                            className={`flex items-start rounded-md text-left hover:bg-accent ${isFocused ? 'ring-1 ring-ring' : ''}`}
                            style={style}
                            onClick={toggle}
                            aria-expanded={isExpanded}
                        >
                            <ChevronRight className={`mt-1 h-4 w-[22px] shrink-0 ${isExpanded ? 'rotate-90' : ''}`} />
                            {row(node.data)}
                        </button>
                    ) : (
                        <div style={style} className={`pl-[22px] ${isFocused ? 'ring-1 ring-ring' : ''}`}>
                            {row(node.data)}
                        </div>
                    );
                }}
            />
        );
    return (
        <div className="grid" style={{ gap }}>
            {entries.map((entry) => (
                <div key={entry.id} style={{ paddingInlineStart: `min(${(entry.level - 1) * indent}px, 45%)` }}>
                    {row(entry)}
                </div>
            ))}
        </div>
    );
}
