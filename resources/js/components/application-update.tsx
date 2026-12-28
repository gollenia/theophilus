import { RefreshCw } from 'lucide-react';
import { createRoot, type Root } from 'react-dom/client';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';

import type { UpdateRelease } from '@/lib/update-release';

export type UpdatePrompt = {
    release: UpdateRelease | null;
    reason: 'available' | 'navigation' | 'load';
    state: 'ready' | 'deferred' | 'updating' | 'blocked' | 'failed' | 'offline';
    apply: () => void;
    defer: () => void;
    reopen: () => void;
};

function ApplicationUpdate({ reason, release, state, apply, defer, reopen }: UpdatePrompt) {
    const { t } = useTranslation('common');
    if (state === 'deferred')
        return (
            <Button className="fixed bottom-4 left-4 z-50 shadow-lg" onClick={reopen}>
                <RefreshCw />
                {t('update.availableTitle')}
            </Button>
        );
    const busy = state === 'updating';
    const error = state === 'ready' || state === 'updating' ? null : t(`update.${state}`);
    const canDefer = !busy && (reason === 'available' || !!error);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && canDefer) defer();
            }}
        >
            <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg">
                        <RefreshCw className="size-5 shrink-0" />
                        {reason === 'available' ? t('update.availableTitle') : t('update.requiredTitle')}
                        {release && (
                            <span className="ml-auto text-sm font-medium text-muted-foreground">{release.version}</span>
                        )}
                    </DialogTitle>
                    <DialogDescription>{t(`update.${reason}`)}</DialogDescription>
                </DialogHeader>
                {release && (
                    <section className="min-w-0 space-y-2 border-t border-neutral-300 pt-4 dark:border-neutral-700">
                        <h3 className="font-semibold">{t('update.whatsNew')}</h3>
                        <ScrollArea lang="de" className="**:data-[slot=scroll-area-viewport]:max-h-[35dvh]">
                            <div className="space-y-2 pr-3 text-sm wrap-anywhere">
                                {release.notes.split(/\r?\n\s*\r?\n/).map((block) => {
                                    if (block.startsWith('### '))
                                        return (
                                            <h4 key={block} className="pt-1 font-medium">
                                                {block.slice(4)}
                                            </h4>
                                        );
                                    if (block.startsWith('- '))
                                        return (
                                            <ul
                                                key={block}
                                                className="list-disc space-y-1.5 pl-5 text-muted-foreground"
                                            >
                                                {block
                                                    .slice(2)
                                                    .split(/\r?\n- /)
                                                    .map((item) => (
                                                        <li key={item}>{item.replace(/\*\*|`/g, '')}</li>
                                                    ))}
                                            </ul>
                                        );
                                    return <p key={block}>{block}</p>;
                                })}
                            </div>
                        </ScrollArea>
                    </section>
                )}
                {busy && (
                    <Progress
                        value={null}
                        aria-label={t('update.updating')}
                        aria-valuetext={t('update.updating')}
                        indicatorClassName="w-1/3 bg-neutral-500 dark:bg-neutral-400 motion-safe:animate-[update-slide_1.6s_ease-in-out_infinite_alternate] motion-reduce:w-full"
                    />
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    {canDefer && (
                        <Button variant="outline" onClick={defer}>
                            {error ? t('update.back') : t('update.later')}
                        </Button>
                    )}
                    <Button onClick={apply} disabled={busy}>
                        {busy ? t('update.updating') : error ? t('retry') : t('update.now')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// A failed page chunk can prevent Inertia from mounting the application root.
let root: Root | undefined;
export function renderUpdatePrompt(prompt: UpdatePrompt) {
    root ??= createRoot(document.body.appendChild(document.createElement('div')));
    root.render(<ApplicationUpdate {...prompt} />);
}
