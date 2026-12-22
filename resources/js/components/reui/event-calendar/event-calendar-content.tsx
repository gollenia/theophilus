import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cn } from 'cn';
import { type ComponentType, type ReactNode, type TouchEvent, useRef } from 'react';
import {
    useEventCalendar,
    useEventCalendarSelector,
    useEventCalendarViewConfig,
} from '@/components/reui/event-calendar/event-calendar';
import { EventCalendarAgendaView } from '@/components/reui/event-calendar/event-calendar-agenda-view';
import { EventCalendarMonthView } from '@/components/reui/event-calendar/event-calendar-month-view';
import { EventCalendarResourceView } from '@/components/reui/event-calendar/event-calendar-resource-view';
import {
    EventCalendarDaysView,
    EventCalendarDayView,
    EventCalendarWeekView,
} from '@/components/reui/event-calendar/event-calendar-time-grid';
import type { CalendarView } from '@/components/reui/event-calendar/event-calendar-types';

const DEFAULT_VIEW_COMPONENTS: Record<CalendarView, ComponentType> = {
    month: EventCalendarMonthView,
    week: EventCalendarWeekView,
    day: EventCalendarDayView,
    days: EventCalendarDaysView,
    agenda: EventCalendarAgendaView,
    resource: EventCalendarResourceView,
};

interface EventCalendarContentProps extends Omit<useRender.ComponentProps<'div'>, 'children'> {
    /** Swap individual view implementations. */
    components?: Partial<Record<CalendarView, ComponentType>>;
    /** Replaces the switchboard entirely; read useEventCalendarView() inside. */
    children?: ReactNode;
}

function useCalendarSwipe(view: CalendarView) {
    const { api } = useEventCalendar();
    const editable = useEventCalendarSelector(
        ({ interactions }) => interactions.drag || interactions.resize || interactions.selectSlot,
    );
    const start = useRef<{ x: number; y: number; view: CalendarView } | null>(null);
    if (editable || (view !== 'week' && view !== 'month')) return;

    function cancel() {
        start.current = null;
    }

    return {
        onTouchStartCapture(event: TouchEvent<HTMLDivElement>) {
            cancel();
            if (event.touches.length !== 1 || !window.matchMedia('(width < 48rem)').matches) return;
            // Portaled popovers bubble through React, and the screen edge belongs to the sidebar.
            const touch = event.touches[0];
            if (!event.currentTarget.contains(event.target as Node) || touch.clientX < 16) return;
            start.current = { x: touch.clientX, y: touch.clientY, view };
        },
        onTouchMoveCapture({ touches }: TouchEvent<HTMLDivElement>) {
            const origin = start.current;
            if (!origin) return;
            if (touches.length !== 1) return cancel();
            const dy = Math.abs(touches[0].clientY - origin.y);
            if (dy > 10 && dy > Math.abs(touches[0].clientX - origin.x)) cancel();
        },
        onTouchCancelCapture: cancel,
        onTouchEndCapture(event: TouchEvent<HTMLDivElement>) {
            const origin = start.current;
            cancel();
            if (!origin || origin.view !== view || event.touches.length) return;
            const touch = event.changedTouches[0];
            const dx = touch.clientX - origin.x;
            if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(touch.clientY - origin.y) * 1.5) return;
            event.preventDefault();
            if (dx < 0) api.next();
            else api.prev();
        },
    };
}

function EventCalendarContent({ className, render, components, children, ...props }: EventCalendarContentProps) {
    const viewConfig = useEventCalendarViewConfig();
    const view = useEventCalendarSelector((state) => state.view);
    const loading = useEventCalendarSelector((state) => state.loading);

    const resolved = {
        ...DEFAULT_VIEW_COMPONENTS,
        ...viewConfig.components,
        ...components,
    };
    // A spread copies keys that hold `undefined`, so `components={{ month: isPro
    // ? ProMonth : undefined }}` would erase the default and render <undefined />.
    const ActiveView = resolved[view] ?? DEFAULT_VIEW_COMPONENTS[view];

    const swipe = useCalendarSwipe(view);
    const defaultProps = {
        ...swipe,
        'data-slot': 'event-calendar-content',
        'data-view': view,
        'data-loading': loading || undefined,
        className: cn(
            'relative flex min-h-0 min-w-0 flex-1 flex-col [--color-border:var(--color-neutral-300)] dark:[--color-border:var(--color-neutral-700)]',
            'data-loading:pointer-events-none data-loading:opacity-60',
            swipe &&
                'max-md:touch-pan-y max-md:touch-pinch-zoom max-md:[&_[data-slot=event-calendar-event]]:touch-auto',
            viewConfig.classNames?.content,
            className,
        ),
        children: children ?? <ActiveView />,
    };

    return useRender({
        defaultTagName: 'div',
        render,
        props: mergeProps<'div'>(defaultProps, props),
    });
}

export type { EventCalendarContentProps };
export { DEFAULT_VIEW_COMPONENTS, EventCalendarContent };
