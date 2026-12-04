import { useCallback, useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { index, store, update } from '@/routes/articles/comments';

type Comment = {
    id: number;
    body: string;
    author: { name: string };
    created_at: string;
    resolved_at: string | null;
    replies?: Comment[];
};
type Props = {
    workspace: { slug: string };
    article: { id: number };
    blockId: string;
    canEdit: boolean;
    onClose: () => void;
    onSummaryChange: (blockId: string, summary: { total: number; open: number }) => void;
};

export function BlockComments({ workspace, article, blockId, canEdit, onClose, onSummaryChange }: Props) {
    const bodyId = useId();
    const [comments, setComments] = useState<Comment[]>([]);
    const [body, setBody] = useState('');
    const [replyTo, setReplyTo] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const workspaceSlug = workspace.slug;
    const articleId = article.id;
    const load = useCallback(
        async (signal?: AbortSignal) => {
            const response = await fetch(
                index.url({ workspace: workspaceSlug, article: articleId }, { query: { block_id: blockId } }),
                {
                    headers: { Accept: 'application/json' },
                    signal,
                },
            );
            if (!response.ok) throw new Error();
            const data: Comment[] = await response.json();
            if (signal?.aborted) return;
            setComments(data);
            onSummaryChange(blockId, {
                total: data.length,
                open: data.filter((comment) => !comment.resolved_at).length,
            });
        },
        [workspaceSlug, articleId, blockId, onSummaryChange],
    );

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        load(controller.signal)
            .catch(() => {
                if (!controller.signal.aborted) setError('Kommentare konnten nicht geladen werden.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [load]);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!body.trim() || busy) return;
        setBusy(true);
        setError('');
        try {
            const response = await fetch(store.url({ workspace, article }), {
                method: 'POST',
                headers: csrfHeaders(),
                body: JSON.stringify({ block_id: blockId, body: body.trim(), parent_id: replyTo }),
            });
            if (!response.ok) throw new Error();
            setBody('');
            setReplyTo(null);
            try {
                await load();
            } catch {
                setError('Der Kommentar wurde gespeichert, aber die Liste konnte nicht aktualisiert werden.');
            }
        } catch {
            setError('Der Kommentar konnte nicht gespeichert werden.');
        } finally {
            setBusy(false);
        }
    }

    async function setResolved(comment: Comment) {
        setBusy(true);
        setError('');
        try {
            const response = await fetch(update.url({ workspace, article, comment: comment.id }), {
                method: 'PATCH',
                headers: csrfHeaders(),
                body: JSON.stringify({ resolved: !comment.resolved_at }),
            });
            if (!response.ok) throw new Error();
            await load();
        } catch {
            setError('Der Status konnte nicht geändert werden.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Blockkommentare</DialogTitle>
                    <DialogDescription>Diskussion zu diesem Block.</DialogDescription>
                </DialogHeader>
                {loading ? (
                    <p className="text-sm text-muted-foreground">Kommentare werden geladen …</p>
                ) : comments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Noch keine Kommentare.</p>
                ) : (
                    <div className="space-y-4">
                        {comments.map((comment) => (
                            <div key={comment.id} className="space-y-2 rounded-md border p-3">
                                <p className="text-sm font-medium">
                                    {comment.author.name}
                                    {comment.resolved_at && (
                                        <span className="ml-2 text-xs text-muted-foreground">Erledigt</span>
                                    )}
                                </p>
                                <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
                                {comment.replies?.map((reply) => (
                                    <div key={reply.id} className="border-l-2 pl-3">
                                        <p className="text-sm font-medium">{reply.author.name}</p>
                                        <p className="whitespace-pre-wrap text-sm">{reply.body}</p>
                                    </div>
                                ))}
                                {canEdit && (
                                    <div className="flex gap-2">
                                        {!comment.resolved_at && (
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="ghost"
                                                disabled={busy}
                                                onClick={() => setReplyTo(comment.id)}
                                            >
                                                Antworten
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            size="xs"
                                            variant="ghost"
                                            disabled={busy}
                                            onClick={() => void setResolved(comment)}
                                        >
                                            {comment.resolved_at ? 'Wieder öffnen' : 'Erledigen'}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                {canEdit && (
                    <form className="space-y-3" onSubmit={submit}>
                        <Field className="gap-2">
                            <FieldLabel htmlFor={bodyId}>{replyTo ? 'Antwort' : 'Neuer Kommentar'}</FieldLabel>
                            <Textarea
                                id={bodyId}
                                value={body}
                                maxLength={10000}
                                disabled={busy}
                                onChange={(event) => setBody(event.target.value)}
                            />
                        </Field>
                        <div className="flex gap-2">
                            <Button type="submit" disabled={busy || !body.trim()}>
                                {replyTo ? 'Antworten' : 'Kommentieren'}
                            </Button>
                            {replyTo && (
                                <Button type="button" variant="ghost" onClick={() => setReplyTo(null)}>
                                    Antwort abbrechen
                                </Button>
                            )}
                        </div>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
