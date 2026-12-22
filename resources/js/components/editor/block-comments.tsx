import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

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
    const { t: tEditor } = useTranslation('editor');

    const bodyId = useId();
    const [comments, setComments] = useState<Comment[]>([]);
    const [body, setBody] = useState('');
    const [replyTo, setReplyTo] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<
        '' | 'commentRefreshFailed' | 'commentSaveFailed' | 'couldNotChangeStatus' | 'couldNotLoadComments'
    >('');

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
                if (!controller.signal.aborted) setError('couldNotLoadComments');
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
                setError('commentRefreshFailed');
            }
        } catch {
            setError('commentSaveFailed');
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
            setError('couldNotChangeStatus');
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
                    <DialogTitle>{tEditor('blockComments')}</DialogTitle>
                    <DialogDescription>{tEditor('discussionAboutThisBlock')}</DialogDescription>
                </DialogHeader>
                {loading ? (
                    <p className="text-sm text-muted-foreground">{tEditor('loadingComments')}</p>
                ) : comments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{tEditor('noCommentsYet')}</p>
                ) : (
                    <div className="space-y-4">
                        {comments.map((comment) => (
                            <div key={comment.id} className="space-y-2 rounded-md border p-3">
                                <p className="text-sm font-medium">
                                    {comment.author.name}
                                    {comment.resolved_at && (
                                        <span className="ml-2 text-xs text-muted-foreground">
                                            {tEditor('resolved')}
                                        </span>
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
                                                {tEditor('reply')}
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            size="xs"
                                            variant="ghost"
                                            disabled={busy}
                                            onClick={() => void setResolved(comment)}
                                        >
                                            {comment.resolved_at ? tEditor('reopen') : tEditor('resolve')}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {tEditor(error)}
                    </p>
                )}
                {canEdit && (
                    <form className="space-y-3" onSubmit={submit}>
                        <Field className="gap-2">
                            <FieldLabel htmlFor={bodyId}>
                                {replyTo ? tEditor('antwort') : tEditor('newComment')}
                            </FieldLabel>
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
                                {replyTo ? tEditor('reply') : tEditor('comment')}
                            </Button>
                            {replyTo && (
                                <Button type="button" variant="ghost" onClick={() => setReplyTo(null)}>
                                    {tEditor('cancelReply')}
                                </Button>
                            )}
                        </div>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
