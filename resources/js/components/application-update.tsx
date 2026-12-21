import { LoaderCircle, RefreshCw } from 'lucide-react';
import { createRoot, type Root } from 'react-dom/client';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export type UpdatePrompt = {
    reason: 'available' | 'navigation' | 'load';
    state: 'ready' | 'deferred' | 'updating' | 'blocked' | 'failed' | 'offline';
    apply: () => void;
    defer: () => void;
    reopen: () => void;
};

const messages = {
    available: 'Eine neue Version von Theophilus steht bereit. Beim Aktualisieren wird die Seite neu geladen.',
    navigation:
        'Für die angeforderte Seite brauchst du die neue Version von Theophilus. Nach dem Update geht es dort weiter.',
    load: 'Ein Teil der Anwendung konnte nicht geladen werden. Aktualisiere Theophilus, um die Seite neu zu laden.',
};
const errors = {
    blocked: 'Beende laufende Aufnahmen und speichere offene Änderungen. Danach kannst du das Update erneut starten.',
    failed: 'Das Update konnte nicht gestartet werden. Bitte versuche es erneut.',
    offline: 'Du bist offline. Stelle die Verbindung wieder her und versuche es erneut.',
};

function ApplicationUpdate({ reason, state, apply, defer, reopen }: UpdatePrompt) {
    if (state === 'deferred')
        return (
            <Button className="fixed bottom-4 left-4 z-50 shadow-lg" onClick={reopen}>
                <RefreshCw />
                Update verfügbar
            </Button>
        );
    const busy = state === 'updating';
    const error = state === 'ready' || state === 'updating' ? null : errors[state];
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
                        {reason === 'available' ? 'Update verfügbar' : 'Update erforderlich'}
                    </DialogTitle>
                    <DialogDescription>{messages[reason]}</DialogDescription>
                </DialogHeader>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    {canDefer && (
                        <Button variant="outline" onClick={defer}>
                            {error ? 'Zurück zur Seite' : 'Später'}
                        </Button>
                    )}
                    <Button onClick={apply} disabled={busy}>
                        {busy ? (
                            <>
                                <LoaderCircle className="animate-spin" />
                                Wird aktualisiert …
                            </>
                        ) : error ? (
                            'Erneut versuchen'
                        ) : (
                            'Jetzt aktualisieren'
                        )}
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
