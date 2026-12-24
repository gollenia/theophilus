import { Import, Music, Sigma, Workflow } from 'lucide-react';
import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { WorkspaceBottomPanel } from '@/components/workspace/WorkspaceBottomPanel';
import { createCodeEditor } from './code-editor';
import { MusicImportView } from './music-import-view';

export function SourceEditor({
    source,
    onClose,
}: {
    source: { editor: PlateEditor; element: TElement };
    onClose: () => void;
}) {
    const { t } = useTranslation('editor');
    const input = useRef<HTMLDivElement>(null);
    const { editor, element } = source;
    const music = element.type === 'music';
    const mermaid = element.type === 'mermaid';
    const property = music ? 'chordpro' : mermaid ? 'source' : 'texExpression';
    const label = t(music ? 'chordproText' : mermaid ? 'mermaidCode' : 'equationLatex');
    const hint = music ? t('cLyricsWithGChords') : mermaid ? 'flowchart LR' : 'E = mc^2';
    const view = useRef<ReturnType<typeof createCodeEditor> | null>(null);
    const [importing, setImporting] = useState(false);
    const target = useRef<ReturnType<typeof editor.api.pathRef> | null>(null);

    const current = useCallback(() => {
        const path = target.current?.current;
        const node = path && editor.api.node<TElement>(path)?.[0];
        return node && node.type === element.type && node.id === element.id ? node : null;
    }, [editor, element]);

    useLayoutEffect(() => {
        const field = input.current;
        const path = editor.api.findPath(element);
        if (!field || !path) return;
        const ref = editor.api.pathRef(path);
        target.current = ref;
        const cm = createCodeEditor(field, property, label, hint, String(element[property] ?? ''), (value) => {
            const at = ref.current;
            if (!at || !current() || editor.api.isReadOnly()) return;
            editor.tf.setNodes({ [property]: value }, { at });
        });
        view.current = cm;
        cm.focus();

        // Leave the document's scroll position alone when the preview is already visible.
        const reveal = () => {
            const node = ref.current && editor.api.node<TElement>(ref.current)?.[0];
            const preview = node && editor.api.toDOMNode(node);
            if (!preview) return;
            const rect = preview.getBoundingClientRect();
            const top = (window.visualViewport?.offsetTop ?? 0) + 72;
            const bottom = field.getBoundingClientRect().top - 60;
            if (bottom <= top) return;
            if (rect.top < top || rect.bottom > bottom) {
                window.scrollBy(0, rect.top - top - Math.max(0, (bottom - top - rect.height) / 2));
            }
        };
        const observer = new ResizeObserver(reveal);
        observer.observe(field);
        return () => {
            observer.disconnect();
            cm.destroy();
            view.current = null;
            ref.unref();
            target.current = null;
        };
    }, [editor, element, property, label, hint, current]);

    return (
        <WorkspaceBottomPanel
            title={label}
            icon={music ? <Music /> : mermaid ? <Workflow /> : <Sigma />}
            actions={
                music && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('importLyrics')}
                        title={t('importLyrics')}
                        onClick={() => setImporting(true)}
                    >
                        <Import />
                    </Button>
                )
            }
            onClose={() => {
                const node = current();
                if (node)
                    editor.api
                        .toDOMNode(node)
                        ?.querySelector<HTMLButtonElement>('button:last-of-type')
                        ?.focus({ preventScroll: true });
                onClose();
            }}
        >
            <div ref={input} className="min-h-0 flex-1 overflow-hidden" />
            {music && importing && (
                <Dialog open onOpenChange={setImporting}>
                    <DialogContent className="flex h-[80vh] max-h-[90vh] flex-col gap-4 sm:max-w-5xl">
                        <DialogHeader>
                            <DialogTitle>{t('importLyrics')}</DialogTitle>
                            <DialogDescription>{t('chordConversionHint')}</DialogDescription>
                        </DialogHeader>
                        <MusicImportView
                            hasExistingSource={!!view.current?.state.doc.toString().trim()}
                            onCancel={() => setImporting(false)}
                            onImport={(value, append) => {
                                const cm = view.current;
                                if (!cm) return;
                                const text = cm.state.doc.toString();
                                const separator = text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
                                cm.dispatch({
                                    changes: {
                                        from: append ? text.length : 0,
                                        to: text.length,
                                        insert: append ? separator + value : value,
                                    },
                                });
                                setImporting(false);
                                cm.focus();
                            }}
                        />
                    </DialogContent>
                </Dialog>
            )}
        </WorkspaceBottomPanel>
    );
}
