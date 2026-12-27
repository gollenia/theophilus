import { setColumns } from '@platejs/layout';
import { ColumnItemPlugin, ColumnPlugin } from '@platejs/layout/react';
import type { TColumnElement, TColumnGroupElement } from 'platejs';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { createContext, type PointerEvent, useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

type ResizeContext = {
    widths: number[];
    begin: (index: number, event: PointerEvent<HTMLButtonElement>) => void;
    move: (event: PointerEvent<HTMLButtonElement>) => void;
    end: (event: PointerEvent<HTMLButtonElement>, commit: boolean) => void;
    adjust: (index: number, delta: number) => void;
};
const ColumnResizeContext = createContext<ResizeContext | null>(null);

function ColumnGroup(props: PlateElementProps<TColumnGroupElement>) {
    const ref = useRef<HTMLDivElement>(null);
    const drag = useRef<{ index: number; x: number; width: number; initial: number[]; current: number[] } | null>(null);
    const [preview, setPreview] = useState<number[] | null>(null);
    const widths =
        preview ??
        props.element.children.map((column) => Number.parseFloat(column.width) || 100 / props.element.children.length);

    function adjusted(initial: number[], index: number, delta: number) {
        const next = [...initial];
        const total = initial[index] + initial[index + 1];
        next[index] = Math.max(12, Math.min(total - 12, initial[index] + delta));
        next[index + 1] = total - next[index];
        return next;
    }
    function commit(next: number[]) {
        const path = props.editor.api.findPath(props.element);
        if (path) setColumns(props.editor, { at: path, widths: next.map((value) => `${Number(value.toFixed(2))}%`) });
    }
    const context: ResizeContext = {
        widths,
        begin(index, event) {
            if (!ref.current) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
                index,
                x: event.clientX,
                width: ref.current.getBoundingClientRect().width,
                initial: [...widths],
                current: [...widths],
            };
        },
        move(event) {
            if (!drag.current?.width) return;
            const active = drag.current;
            active.current = adjusted(active.initial, active.index, ((event.clientX - active.x) / active.width) * 100);
            setPreview(active.current);
        },
        end(event, shouldCommit) {
            if (!drag.current) return;
            if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
            if (shouldCommit) commit(drag.current.current);
            drag.current = null;
            setPreview(null);
        },
        adjust(index, delta) {
            commit(adjusted(widths, index, delta));
        },
    };

    return (
        <PlateElement {...props} className="my-3 overflow-x-auto">
            <ColumnResizeContext.Provider value={context}>
                <div
                    ref={ref}
                    className={
                        props.element.showColumnDividers === true
                            ? 'flex divide-x divide-neutral-300 dark:divide-neutral-700'
                            : 'flex'
                    }
                    style={{ minWidth: props.element.children.length * 120 }}
                >
                    {props.children}
                </div>
            </ColumnResizeContext.Provider>
        </PlateElement>
    );
}

function Column(props: PlateElementProps<TColumnElement>) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(ColumnResizeContext);
    const readOnly = useReadOnly();
    const path = props.editor.api.findPath(props.element);
    const index = path?.at(-1) ?? 0;
    const width = context?.widths[index] ?? (Number.parseFloat(props.element.width) || 100);
    return (
        <PlateElement
            {...props}
            className="group/column relative min-w-0 shrink-0 px-2 first:pl-0 last:pr-0"
            style={{ width: `${width}%` }}
        >
            {props.children}
            {!readOnly && context && index < context.widths.length - 1 && (
                <button
                    type="button"
                    contentEditable={false}
                    aria-label={tEditor('columnWidth', { index: index + 1 })}
                    title={tEditor('resizeColumn')}
                    className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none rounded opacity-0 hover:bg-ring/40 hover:opacity-100 focus-visible:bg-ring/40 focus-visible:opacity-100"
                    onPointerDown={(event) => context.begin(index, event)}
                    onPointerMove={context.move}
                    onPointerUp={(event) => context.end(event, true)}
                    onPointerCancel={(event) => context.end(event, false)}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                            event.preventDefault();
                            context.adjust(index, event.key === 'ArrowLeft' ? -2 : 2);
                        }
                    }}
                />
            )}
        </PlateElement>
    );
}

export const ColumnKit = [ColumnPlugin.withComponent(ColumnGroup), ColumnItemPlugin.withComponent(Column)];
