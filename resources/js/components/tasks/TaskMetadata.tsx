import { Link } from '@inertiajs/react';
import { Bell, CircleDashed, Link2, Paperclip, Repeat2 } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { TagBadge } from '@/components/tags/TagBadge';
import { show } from '@/routes/articles';
import type { Task } from './tasks';

export function TaskMetadata({ task, board }: { task: Task; board: boolean }) {
    const { t: tPlan } = useTranslation('planning');

    return (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground empty:hidden">
            {task.tags.map((tag) => (
                <TagBadge key={tag.id} tag={tag} />
            ))}
            {!board && task.status === 'in_progress' && (
                <span className="flex items-center gap-1">
                    <CircleDashed size={14} />
                    {tPlan('inProgress')}
                </span>
            )}
            {task.attachments.length > 0 && (
                <span className="flex items-center gap-1">
                    <Paperclip size={14} />
                    {task.attachments.length}
                </span>
            )}
            {task.articles.length > 0 && (
                <span className="flex min-w-0 items-start gap-1">
                    <Link2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere">
                        <span className="sr-only">{tPlan('linkedPages')} </span>
                        {task.articles.map((article, index) => (
                            <Fragment key={article.id}>
                                {index > 0 && ', '}
                                <Link
                                    href={show([article.workspace.slug, article.id])}
                                    draggable={false}
                                    className="hover:text-foreground hover:underline"
                                >
                                    {article.title || tPlan('untitled')}
                                </Link>
                            </Fragment>
                        ))}
                    </span>
                </span>
            )}
            {task.reminder_minutes !== null && <Bell size={14} aria-label={tPlan('reminder')} />}
            {task.recurrence_interval && <Repeat2 size={15} aria-label={tPlan('recurring')} />}
        </div>
    );
}
