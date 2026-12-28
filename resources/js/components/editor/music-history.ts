import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { StateEffect, StateField } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { type Arrangement, readArrangement, type SongState, trackSong } from './music-arrangement.ts';

const restore = StateEffect.define<SongState>();
export const songState = StateField.define<SongState>({
    create: () => ({ arrangement: null, removed: new Map() }),
    update(previous, tr) {
        // Grouped typing replays multiple inverse snapshots, newest first.
        const effect = tr.effects.findLast((e) => e.is(restore));
        return effect ? effect.value : trackSong(previous, tr);
    },
});

export function musicHistory(value: unknown) {
    return [
        songState.init(() => ({ arrangement: readArrangement(value), removed: new Map() })),
        invertedEffects.of((tr) => {
            const previous = tr.startState.field(songState);
            return tr.effects.some((e) => e.is(restore)) || (tr.docChanged && previous.arrangement)
                ? [restore.of(previous)]
                : [];
        }),
    ];
}

export function setArrangement(view: EditorView, arrangement: Arrangement | null) {
    view.dispatch({
        effects: restore.of({ arrangement, removed: arrangement ? view.state.field(songState).removed : new Map() }),
        annotations: isolateHistory.of('full'),
    });
}
export function replaceSong() {
    return { effects: restore.of({ arrangement: null, removed: new Map() }), annotations: isolateHistory.of('full') };
}
