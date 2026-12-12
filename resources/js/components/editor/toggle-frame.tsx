import { TogglePlugin } from '@platejs/toggle/react';
import type { TElement } from 'platejs';
import { type PlateEditor, useEditorSelector, usePluginOption } from 'platejs/react';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { type IndentedBlock, type ToggleFrameSegment, toggleFrameSegments } from './toggle-structure';

const ToggleFramesContext = createContext<ToggleFrameSegment[][] | null>(null);

export function ToggleFramesProvider({ children }: { children: ReactNode }) {
    const structure = useEditorSelector(
        (editor) =>
            JSON.stringify(
                editor.children.map(({ id, type, indent, listStyleType }) => ({ id, type, indent, listStyleType })),
            ),
        [],
    );
    const openIds = usePluginOption(TogglePlugin, 'openIds');
    const frames = useMemo(() => {
        const blocks = JSON.parse(structure) as IndentedBlock[];
        const open = new Set<number>();
        blocks.forEach((block, index) => {
            if (typeof block.id === 'string' && openIds?.has(block.id)) open.add(index);
        });
        return toggleFrameSegments(blocks, open);
    }, [structure, openIds]);
    return <ToggleFramesContext.Provider value={frames}>{children}</ToggleFramesContext.Provider>;
}

export function useToggleFrames(editor: PlateEditor, element: TElement): ToggleFrameSegment[] {
    const frames = useContext(ToggleFramesContext);
    const path = editor.api.findPath(element);
    return path && frames ? (frames[path[0]] ?? []) : [];
}

export function toggleFrameClass(frames: ToggleFrameSegment[]): string {
    return `${frames.some((frame) => !frame.first) ? '!mt-0' : ''} ${frames.some((frame) => frame.last && !frame.first) ? 'pb-4' : ''}`;
}

export function ToggleFrameBorders({ frames }: { frames: ToggleFrameSegment[] }) {
    return frames.map((frame) => (
        <div
            key={frame.index}
            aria-hidden="true"
            contentEditable={false}
            className={`pointer-events-none absolute inset-y-0 right-0 border-x border-neutral-300 dark:border-neutral-700 ${frame.first ? 'rounded-t-lg border-t' : ''} ${frame.last ? 'rounded-b-lg border-b' : ''}`}
            style={{ left: `${frame.depth * 1.5}rem` }}
        />
    ));
}
