import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronDown, Link2 } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { parseBlockLink } from '@/components/editor/block-link';
import type { BlockReferenceDesign } from '@/components/editor/block-reference-design';
import { useArticleLinkNavigation } from '@/components/editor/use-article-link-navigation';

export function BlockReferenceDisplay({
    design,
    url,
    title,
    children,
    hasMarker = false,
}: {
    design: BlockReferenceDesign;
    url: string;
    title: string;
    children: ReactNode;
    hasMarker?: boolean;
}) {
    const { t: tEditor } = useTranslation('editor');

    const navigate = useArticleLinkNavigation();
    const reference = parseBlockLink(url);
    function open(event: MouseEvent<HTMLAnchorElement>) {
        if (!reference || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
        event.preventDefault();
        void navigate(url, reference.block);
    }
    const source = (
        <a
            href={url}
            onClick={open}
            aria-label={tEditor('original', { title })}
            title={tEditor('openOriginal')}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
        >
            <Link2 aria-hidden="true" className="size-4" />
        </a>
    );
    if (design === 'link')
        return (
            <a
                href={url}
                onClick={open}
                className="inline-flex items-center gap-2 text-primary underline-offset-4 hover:underline"
            >
                <Link2 aria-hidden="true" className="size-4" />
                {title || tEditor('blockReference')}
            </a>
        );
    if (design === 'accordion')
        return (
            <Collapsible.Root className="my-3 rounded-lg border border-neutral-300 dark:border-neutral-700">
                <div className="flex items-center gap-2 px-3 py-2">
                    <Collapsible.Trigger className="group flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
                        <ChevronDown
                            aria-hidden="true"
                            className="size-4 shrink-0 -rotate-90 transition-transform group-data-panel-open:rotate-0"
                        />
                        <span className="truncate">{title || tEditor('blockReference')}</span>
                    </Collapsible.Trigger>
                    {source}
                </div>
                <Collapsible.Panel
                    keepMounted
                    className="border-t border-neutral-300 px-4 py-3 dark:border-neutral-700 print:block"
                >
                    {children}
                </Collapsible.Panel>
            </Collapsible.Root>
        );
    return (
        <div className="group/reference relative min-w-0">
            <div className="min-w-0">{children}</div>
            <div
                className={`absolute top-0 left-full ${hasMarker ? 'ml-16' : 'ml-1'} opacity-0 transition-opacity group-hover/reference:opacity-100 group-focus-within/reference:opacity-100`}
            >
                {source}
            </div>
        </div>
    );
}
