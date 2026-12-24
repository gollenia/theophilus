import { useTranslation } from 'react-i18next';
import { PanelResizeHandle } from './PanelResizeHandle';
import { maxSidebarWidth, minSidebarWidth } from './sidebarWidth';

export function SidebarResizeHandle({
    width,
    onWidthChange,
}: {
    width: number;
    onWidthChange: (width: number) => void;
}) {
    const { t } = useTranslation('navigation');
    return (
        <PanelResizeHandle
            edge="right"
            label={t('sidebar.resize')}
            min={minSidebarWidth}
            max={maxSidebarWidth}
            size={width}
            onResize={onWidthChange}
            className="absolute inset-y-0 -right-1 z-10 h-full w-2 cursor-col-resize touch-none border-0 outline-none hover:bg-primary/20 focus-visible:bg-primary/30"
        />
    );
}
