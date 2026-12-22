import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { maxSidebarWidth, minSidebarWidth } from './sidebarWidth';

export function SidebarResizeHandle({
    width,
    onWidthChange,
}: {
    width: number;
    onWidthChange: (width: number) => void;
}) {
    const { t } = useTranslation('navigation');
    const drag = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null);

    return (
        <hr
            aria-label={t('sidebar.resize')}
            aria-orientation="vertical"
            aria-valuemin={minSidebarWidth}
            aria-valuemax={maxSidebarWidth}
            aria-valuenow={width}
            tabIndex={0}
            className="absolute inset-y-0 -right-1 z-10 h-full w-2 cursor-col-resize touch-none border-0 outline-none hover:bg-primary/20 focus-visible:bg-primary/30"
            onPointerDown={(event) => {
                if (event.button !== 0) return;
                drag.current = { pointerId: event.pointerId, startX: event.clientX, startWidth: width };
                event.currentTarget.setPointerCapture(event.pointerId);
                event.preventDefault();
            }}
            onPointerMove={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                onWidthChange(drag.current.startWidth + event.clientX - drag.current.startX);
            }}
            onPointerUp={() => {
                drag.current = null;
            }}
            onPointerCancel={() => {
                drag.current = null;
            }}
            onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    onWidthChange(width + (event.key === 'ArrowRight' ? 16 : -16));
                } else if (event.key === 'Home' || event.key === 'End') {
                    event.preventDefault();
                    onWidthChange(event.key === 'Home' ? minSidebarWidth : maxSidebarWidth);
                }
            }}
        />
    );
}
