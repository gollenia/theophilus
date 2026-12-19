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
        <details className="mb-3 text-sm text-muted-foreground">
            <summary className="w-fit cursor-pointer hover:text-foreground">
                {drafts.length === 1 ? 'Lokalen Entwurf prüfen' : `${drafts.length} lokale Entwürfe prüfen`}
            </summary>
            <div className="mt-2 space-y-3 rounded-md border border-border p-3 text-foreground">
                {drafts.map((draft) => {
                    const compatible = draft.baseVersion === currentVersion;
                    return (
                        <div key={draft.id} className="space-y-2 border-t border-border pt-2 first:border-0 first:pt-0">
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
            </div>
        </details>
    );
}
