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

export type UpdatePrompt = {
    reason: 'available' | 'navigation' | 'load';
    state: 'ready' | 'deferred' | 'updating' | 'blocked' | 'failed' | 'offline';
    apply: () => void;
    defer: () => void;
    reopen: () => void;
};

function ApplicationUpdate({ reason, state, apply, defer, reopen }: UpdatePrompt) {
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
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-lg">
                        <RefreshCw className="size-5 shrink-0" />
                        {reason === 'available' ? t('update.availableTitle') : t('update.requiredTitle')}
                    </DialogTitle>
                    <DialogDescription>{t(`update.${reason}`)}</DialogDescription>
                </DialogHeader>
                {busy && (
                    <Progress
                        value={null}
                        aria-label={t('update.updating')}
                        aria-valuetext={t('update.updating')}
                        indicatorClassName="w-1/3 bg-linear-to-r from-indigo-500 via-violet-500 to-fuchsia-500 motion-safe:animate-[update-slide_1.2s_ease-in-out_infinite_alternate] motion-reduce:w-full"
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
