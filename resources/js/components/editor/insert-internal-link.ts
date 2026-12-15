import { upsertLink } from '@platejs/link';
import { KEYS, RangeApi, type SlateEditor } from 'platejs';

export function insertInternalLink(editor: SlateEditor, url: string, title: string): boolean {
    const selection = editor.selection;
    if (!selection) return false;
    const existing = editor.api.above({ at: selection, match: { type: editor.getType(KEYS.link) } });
    const text = RangeApi.isCollapsed(selection) && !existing ? title || 'Unbenannt' : undefined;
    return upsertLink(editor, { url, text }) === true;
}
