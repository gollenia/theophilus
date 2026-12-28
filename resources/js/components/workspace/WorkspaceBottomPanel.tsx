import { Maximize2, Minimize2, PanelTopClose, PanelTopOpen, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useKeyboardEdge } from '@/components/editor/use-keyboard-edge';
import { Button } from '@/components/ui/button';
import { ControlTooltip } from '@/components/ui/tooltip';
import { PanelResizeHandle } from './PanelResizeHandle';

export function WorkspaceBottomPanel({
    title,
    titleSlot,
    icon,
    children,
    actions,
    toolbar,
    onClose,
}: {
    title: string;
    titleSlot?: ReactNode;
    icon: ReactNode;
    children: ReactNode;
    actions?: ReactNode;
    toolbar?: ReactNode;
    onClose: () => void;
}) {
    const { t } = useTranslation('navigation');
    const [viewport, setViewport] = useState(() => (typeof window === 'undefined' ? 768 : window.innerHeight));
    const ref = useKeyboardEdge<HTMLElement>(setViewport);
    const [preferred, setPreferred] = useState<number | null>(null);
    const [maximized, setMaximized] = useState(false);
    const [expanded, setExpanded] = useState(true);
    const { t: tTools } = useTranslation('snippets');
    const toolbarLabel = tTools(expanded ? 'hide' : 'show');
    const extra = toolbar && expanded ? 41 : 0;
    const min = Math.min(128 + extra, Math.max(92 + extra, viewport - 120));
    const max = Math.max(min, viewport - 56);
    const normalMax = Math.max(min, max - 80);
    const height = maximized
        ? max
        : Math.max(min, Math.min(preferred ?? Math.min(248, Math.round(viewport * 0.34)) + extra, normalMax));
    const toggleLabel = t(maximized ? 'bottomPanel.restore' : 'bottomPanel.maximize');

    return (
        <section
            ref={ref}
            data-workspace-bottom-panel=""
            aria-label={title}
            className="sticky bottom-0 z-20 mb-(--editor-bottom-offset) flex min-w-0 shrink-0 flex-col border-t border-neutral-300 bg-background pb-(--editor-safe-bottom) shadow-[0_-4px_12px_rgb(0_0_0/0.04)] dark:border-neutral-700 print:hidden"
            style={{ height }}
            onKeyDown={(event) => {
                if (
                    event.key === 'Escape' &&
                    !event.defaultPrevented &&
                    event.currentTarget.contains(event.target as Node) &&
                    !event.nativeEvent.isComposing
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                    onClose();
                }
            }}
        >
            <PanelResizeHandle
                label={t('bottomPanel.resize')}
                edge="top"
                min={min}
                max={maximized ? max : normalMax}
                size={height}
                onResize={(next) => {
                    setMaximized(false);
                    setPreferred(next);
                }}
                className="absolute inset-x-0 -top-2 z-10 h-4 cursor-row-resize touch-none border-0 outline-none after:absolute after:top-1.5 after:left-1/2 after:h-1 after:w-12 after:-translate-x-1/2 after:rounded-full after:bg-neutral-300 hover:after:bg-primary focus-visible:after:bg-primary dark:after:bg-neutral-600"
            />
            <div
                className={`flex min-h-11 shrink-0 items-center gap-1 border-b border-neutral-300 bg-muted/40 px-3 dark:border-neutral-700 ${titleSlot ? 'flex-wrap justify-end py-1' : ''}`}
            >
                {titleSlot ? (
                    <div className="mr-auto shrink-0">{titleSlot}</div>
                ) : (
                    <h2 className="mr-auto flex min-w-0 items-center gap-2 text-sm font-medium [&_svg]:size-4">
                        {icon}
                        <span className="truncate">{title}</span>
                    </h2>
                )}
                {titleSlot ? <div className="flex items-center gap-1">{actions}</div> : actions}
                {toolbar && (
                    <ControlTooltip label={toolbarLabel} side="top">
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-expanded={expanded}
                            aria-label={toolbarLabel}
                            onClick={() => setExpanded(!expanded)}
                        >
                            {expanded ? <PanelTopClose /> : <PanelTopOpen />}
                        </Button>
                    </ControlTooltip>
                )}
                <ControlTooltip label={toggleLabel} side="top">
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={toggleLabel}
                        onClick={() => setMaximized(!maximized)}
                    >
                        {maximized ? <Minimize2 /> : <Maximize2 />}
                    </Button>
                </ControlTooltip>
                <ControlTooltip label={t('bottomPanel.close')} side="top">
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={t('bottomPanel.close')}
                        onClick={onClose}
                    >
                        <X />
                    </Button>
                </ControlTooltip>
            </div>
            {expanded && toolbar}
            {children}
        </section>
    );
}
