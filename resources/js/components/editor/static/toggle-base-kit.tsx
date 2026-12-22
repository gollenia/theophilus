import { BaseTogglePlugin } from '@platejs/toggle';
import { ChevronDown } from 'lucide-react';
import { createSlatePlugin, type Value } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleFrameBorders, toggleFrameClass } from '@/components/editor/toggle-frame';
import {
    type ToggleFrameSegment,
    toggleAncestorIndexes,
    toggleFrameSegments,
} from '@/components/editor/toggle-structure';
import { Button } from '@/components/ui/button';

type ToggleState = {
    ancestors: number[][];
    frames: ToggleFrameSegment[][];
    open: Set<number>;
    toggle: (index: number) => void;
};
const StaticToggleContext = createContext<ToggleState | null>(null);

export function StaticToggleProvider({ value, children }: { value: Value; children: ReactNode }) {
    const ancestors = useMemo(() => toggleAncestorIndexes(value), [value]);
    const [open, setOpen] = useState<Set<number>>(() => new Set());
    const state = useMemo<ToggleState>(
        () => ({
            ancestors,
            frames: toggleFrameSegments(value, open),
            open,
            toggle: (index) =>
                setOpen((current) => {
                    const next = new Set(current);
                    if (next.has(index)) next.delete(index);
                    else next.add(index);
                    return next;
                }),
        }),
        [ancestors, open, value],
    );
    return <StaticToggleContext.Provider value={state}>{children}</StaticToggleContext.Provider>;
}

function StaticToggle(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const state = useContext(StaticToggleContext);
    const index = props.path[0];
    const open = state?.open.has(index) ?? true;
    return (
        <SlateElement {...props} className="relative min-h-10 px-3 py-3 pr-10 font-medium">
            {props.children}
            {state && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={open ? tEditor('collapseContent') : tEditor('expandContent')}
                    aria-expanded={open}
                    onClick={() => state.toggle(index)}
                    className="absolute top-2 right-1 text-muted-foreground print:hidden"
                >
                    <ChevronDown
                        aria-hidden="true"
                        className={`size-4 transition-transform ${open ? '' : '-rotate-90'}`}
                    />
                </Button>
            )}
        </SlateElement>
    );
}

function ToggleVisibility({ index, children }: { index: number; children: ReactNode }) {
    const state = useContext(StaticToggleContext);
    const visible = !state || (state.ancestors[index] ?? []).every((parent) => state.open.has(parent));
    if (!visible) return <div className="hidden print:block">{children}</div>;
    const frames = state?.frames[index] ?? [];
    if (!frames.length) return children;
    return (
        <div className={`relative ${toggleFrameClass(frames)}`}>
            <ToggleFrameBorders frames={frames} />
            {children}
        </div>
    );
}

export const BaseStaticToggle = BaseTogglePlugin.withComponent(StaticToggle);
export const BaseStaticToggleVisibility = createSlatePlugin({
    key: 'static_toggle_visibility',
    render: {
        aboveNodes: ({ path }) => {
            if (path?.length !== 1) return;
            const index = path[0];
            return ({ children }) => <ToggleVisibility index={index}>{children}</ToggleVisibility>;
        },
    },
});
