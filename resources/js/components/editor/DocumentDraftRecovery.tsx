import { useState } from 'react';
import type { DocumentDraft } from '@/components/editor/document-drafts';
import { Button } from '@/components/ui/button';

function draftText(value: unknown): string {
    if (typeof value !== 'object' || value === null) return '';
    if (Array.isArray(value)) return value.map(draftText).filter(Boolean).join('\n');
    const node = value as { text?: unknown; children?: unknown };
    if (typeof node.text === 'string') return node.text;
    if (!Array.isArray(node.children)) return '';
    return node.children.map(draftText).join('');
}

function downloadDraft(draft: DocumentDraft) {
    const blob = new Blob([JSON.stringify(draft.content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `theophilus-entwurf-${draft.articleId}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DocumentDraftRecovery({
    drafts,
    currentVersion,
    restore,
    discard,
}: {
    drafts: DocumentDraft[];
    currentVersion: number;
    restore: (draft: DocumentDraft) => boolean;
    discard: (draft: DocumentDraft) => Promise<void>;
}) {
    const [message, setMessage] = useState('');
    if (drafts.length === 0) return null;
    return (
        <section
            aria-label="Lokale Dokumententwürfe"
            className="mb-4 space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
        >
            <p className="font-medium">Ungespeicherte lokale Entwürfe gefunden</p>
            <p>Diese Entwürfe liegen nur in diesem Browser. Prüfe sie, bevor du sie verwirfst.</p>
            {drafts.map((draft) => {
                const compatible = draft.baseVersion === currentVersion;
                return (
                    <div key={draft.id} className="space-y-2 border-t border-amber-300 pt-2 dark:border-amber-800">
                        <p>Stand: {new Date(draft.updatedAt).toLocaleString('de-AT')}</p>
                        {!compatible && (
                            <p>
                                Die Serverversion wurde inzwischen geändert. Der Entwurf wird nicht automatisch
                                übernommen.
                            </p>
                        )}
                        <details>
                            <summary className="cursor-pointer underline">Text des Entwurfs ansehen</summary>
                            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-2 text-foreground">
                                {draftText(draft.content) || 'Dieser Entwurf enthält keinen einfachen Text.'}
                            </pre>
                        </details>
                        <div className="flex flex-wrap gap-2">
                            {compatible && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                        setMessage(
                                            restore(draft)
                                                ? 'Entwurf wiederhergestellt. Die ursprüngliche lokale Sicherung bleibt bis zum Verwerfen erhalten.'
                                                : 'Bitte sichere zuerst die aktuellen Änderungen und versuche es erneut.',
                                        )
                                    }
                                >
                                    Wiederherstellen
                                </Button>
                            )}
                            <Button type="button" variant="outline" size="sm" onClick={() => downloadDraft(draft)}>
                                Entwurf als JSON herunterladen
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    if (window.confirm('Diesen lokalen Entwurf endgültig verwerfen?'))
                                        void discard(draft);
                                }}
                            >
                                Verwerfen
                            </Button>
                        </div>
                    </div>
                );
            })}
            {message && <p role="status">{message}</p>}
        </section>
    );
}
