import { Link } from '@inertiajs/react';
import { Bell, CircleDashed, Link2, Paperclip, Repeat2 } from 'lucide-react';
import { Fragment } from 'react';
import { colorStyle } from '@/lib/color-palette';
import { show } from '@/routes/articles';
import type { Task } from './tasks';

export function TaskMetadata({ task, board }: { task: Task; board: boolean }) {
    return (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground empty:hidden">
            {task.tags.map((tag) => (
                <span
                    key={tag.id}
                    className={`max-w-full truncate rounded-md px-2 py-0.5 text-xs ${colorStyle(tag.color).icon}`}
                >
                    {tag.name}
                </span>
            ))}
            {!board && task.status === 'in_progress' && (
                <span className="flex items-center gap-1">
                    <CircleDashed size={14} />
                    In Arbeit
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
                        <span className="sr-only">Verknüpfte Seiten </span>
                        {task.articles.map((article, index) => (
                            <Fragment key={article.id}>
                                {index > 0 && ', '}
                                <Link
                                    href={show([article.workspace.slug, article.id])}
                                    draggable={false}
                                    className="hover:text-foreground hover:underline"
                                >
                                    {article.title || 'Ohne Titel'}
                                </Link>
                            </Fragment>
                        ))}
                    </span>
                </span>
            )}
            {task.reminder_minutes !== null && <Bell size={14} aria-label="Erinnerung" />}
            {task.recurrence_interval && <Repeat2 size={15} aria-label="Wiederkehrend" />}
        </div>
    );
}
