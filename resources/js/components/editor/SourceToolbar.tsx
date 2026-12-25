import type { EditorView } from '@codemirror/view';
import { ChevronDown, Ellipsis } from 'lucide-react';
import { Fragment, type RefObject, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Toolbar, ToolbarButton, ToolbarSeparator } from '@/components/ui/toolbar';
import { insertSourceSnippet, type SourceSnippet, type SourceTools } from './source-snippets';

type EditorRef = RefObject<EditorView | null>;

function SnippetMenu({ items, view, greek = false }: { items: SourceSnippet[]; view: EditorRef; greek?: boolean }) {
    const { t } = useTranslation('snippets');
    const chosen = useRef(false);
    const label = t(greek ? 'greek' : 'more');
    return (
        <DropdownMenu
            onOpenChange={(open) => {
                if (open) chosen.current = false;
            }}
        >
            <DropdownMenuTrigger
                render={<ToolbarButton type="button" className="shrink-0" aria-label={label} title={label} />}
            >
                {greek ? (
                    <>
                        {/* i18n-ignore-next-line: Greek letter symbols are language independent. */}
                        <span aria-hidden>αβ</span>
                        <ChevronDown className="size-3" />
                    </>
                ) : (
                    <Ellipsis />
                )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side="top"
                align="end"
                className="w-max max-w-[90vw]"
                finalFocus={() => {
                    if (!chosen.current) return true;
                    view.current?.focus();
                    return false;
                }}
            >
                {items.map((item) => (
                    <DropdownMenuItem
                        key={item.label}
                        onClick={() => {
                            if (!view.current) return;
                            chosen.current = true;
                            insertSourceSnippet(view.current, item);
                        }}
                    >
                        {item.symbol && (
                            <span aria-hidden className="min-w-7 text-center">
                                {item.symbol}
                            </span>
                        )}
                        {t(item.label)}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function SourceToolbar({ tools, view }: { tools: SourceTools; view: EditorRef }) {
    const { t } = useTranslation('snippets');
    return (
        <Toolbar
            aria-label={t('toolbar')}
            className="min-w-0 shrink-0 gap-0.5 overflow-x-auto border-b border-neutral-300 px-2 py-1 text-muted-foreground dark:border-neutral-700 [scrollbar-width:none]"
        >
            {tools.groups.map((group, index) => (
                <Fragment key={group[0].label}>
                    {index > 0 && <ToolbarSeparator className="mx-1 h-4 bg-neutral-300 dark:bg-neutral-700" />}
                    {group.map((item) => (
                        <ToolbarButton
                            key={item.label}
                            type="button"
                            aria-label={t(item.label)}
                            tooltip={item.symbol ? t(item.label) : undefined}
                            className={`shrink-0 hover:text-foreground focus-visible:ring-inset ${item.symbol ? 'text-base' : 'text-xs'}`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                                if (view.current) insertSourceSnippet(view.current, item);
                            }}
                        >
                            {item.symbol ?? t(item.label)}
                        </ToolbarButton>
                    ))}
                </Fragment>
            ))}
            {tools.greek && <SnippetMenu items={tools.greek} view={view} greek />}
            <SnippetMenu items={tools.more} view={view} />
        </Toolbar>
    );
}
