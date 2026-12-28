import type { Extension } from '@codemirror/state';
import type { EditorView, ViewUpdate } from '@codemirror/view';
import type { TFunction } from 'i18next';
import { ListTree, type LucideIcon, Music, Sigma, Workflow } from 'lucide-react';
import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { type ComponentType, lazy, type RefObject } from 'react';
import type { CodeSyntax } from './code-editor';
import { equationMode, equationModes } from './equation-mode.ts';
import { musicHistory, songState } from './music-history.ts';
import { outlineExtensions } from './outline/extensions.ts';
import { chemistryTools, chordTools, mathTools, mermaidTools, type SourceTools, unitTools } from './source-snippets.ts';

export type SourceBlock = { editor: PlateEditor; element: TElement };
export type SourceActionsProps = {
    view: RefObject<EditorView | null>;
    element: TElement;
    update: (fields: Partial<TElement>) => boolean;
};
export type SourceInspectorProps = {
    source: SourceBlock;
    canEdit: boolean;
    onChange: (source: SourceBlock | null) => void;
};

export type SourceDefinition = {
    icon: LucideIcon;
    field: string;
    syntax: (element: TElement, t: TFunction<'editor'>) => CodeSyntax;
    label: (t: TFunction<'editor'>) => string;
    toolbar?: (element: TElement) => SourceTools;
    actions?: ComponentType<SourceActionsProps>;
    extensions?: Extension;
    liveInspector?: boolean;
    secondary?: {
        label: (t: TFunction<'editor'>) => string;
        sourceLabel: string;
        panel: ComponentType<{ view: EditorView }>;
        extensions: (element: TElement) => Extension;
        changes: (update: ViewUpdate) => Partial<TElement> | undefined;
    };
    inspector?: ComponentType<SourceInspectorProps>;
};

const equation: SourceDefinition = {
    icon: Sigma,
    field: 'texExpression',
    syntax: (element) => equationModes[equationMode(element.mode)],
    label: (t) => t('equationLatex'),
    toolbar: (element) =>
        ({ math: mathTools, chemistry: chemistryTools, units: unitTools })[equationMode(element.mode)],
    actions: lazy(() => import('./EquationEditorActions')),
    inspector: lazy(() => import('./equation-inspector')),
};

const sourceEditors = new Map<string, SourceDefinition>([
    [
        'outline',
        {
            icon: ListTree,
            field: 'source',
            label: (t) => t('outlineBlock'),
            syntax: (_, t) => ({ language: 'outline', placeholder: t('outlineHint') }),
            extensions: outlineExtensions,
            liveInspector: true,
            actions: lazy(() => import('./outline/actions')),
            inspector: lazy(() => import('./outline/inspector')),
            toolbar: () => ({
                groups: [
                    [
                        { label: 'outlineRow', template: '[#{1:A}] (#{2}) #{3}', line: true, selectionField: 3 },
                        { label: 'outlineSub', template: '(#{1}) ' },
                    ],
                ],
                more: [{ label: 'outlineMarker', template: '[#{1:A}] ' }],
            }),
        },
    ],
    ['equation', equation],
    ['inline_equation', equation],
    [
        'mermaid',
        {
            icon: Workflow,
            toolbar: () => mermaidTools,
            field: 'source',
            syntax: () => ({ language: 'mermaid', placeholder: 'flowchart LR' }),
            label: (t) => t('mermaidCode'),
            inspector: lazy(() => import('./mermaid-inspector')),
        },
    ],
    [
        'music',
        {
            icon: Music,
            toolbar: () => chordTools,
            field: 'chordpro',
            secondary: {
                sourceLabel: 'ChordPro',
                label: (t) => t('songOrder'),
                panel: lazy(() => import('./MusicArrangementEditor')),
                extensions: (element) => musicHistory(element.arrangement),
                changes: ({ state, startState }) => {
                    const next = state.field(songState).arrangement;
                    return next !== startState.field(songState).arrangement ? { arrangement: next } : undefined;
                },
            },
            syntax: (_, t) => ({ language: 'chordpro', placeholder: t('cLyricsWithGChords') }),
            label: (t) => t('chordproText'),
            actions: lazy(() => import('./MusicEditorActions')),
            inspector: lazy(() => import('./music-inspector')),
        },
    ],
]);

export function getSourceEditor(type: unknown) {
    return typeof type === 'string' ? sourceEditors.get(type) : undefined;
}
