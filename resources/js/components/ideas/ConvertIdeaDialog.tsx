import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PagePicker } from '@/components/workspace/PagePicker';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { request } from '@/lib/json-request';
import { parents } from '@/routes/ideas';

export type Destination = { workspace_id: number; parent_id: number | null; title: string };
export function ConvertIdeaDialog({
    workspaces,
    initialTitle,
    close,
    submit,
}: {
    workspaces: WorkspaceSummary[];
    initialTitle: string;
    close: () => void;
    submit: (data: Destination) => Promise<void>;
}) {
    const [title, setTitle] = useState(initialTitle);
    const [workspace, setWorkspace] = useState(String(workspaces[0]?.id ?? ''));
    const [parent, setParent] = useState('root');
    const [items, setItems] = useState<{ id: number; title: string }[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!workspace) return;
        const controller = new AbortController();
        setItems([]);
        setParent('root');
        setError('');
        request<typeof items>(parents(Number(workspace)), undefined, controller.signal)
            .then(setItems)
            .catch(() => {
                if (!controller.signal.aborted) setError('Seiten konnten nicht geladen werden.');
            });
        return () => controller.abort();
    }, [workspace]);
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>In Seite umwandeln</DialogTitle>
                    <DialogDescription>
                        Die Idee verschwindet aus deiner privaten Liste. Die Seite und ihre Aufnahmen sind im
                        Ziel-Workspace für dessen Mitglieder zugänglich.
                    </DialogDescription>
                </DialogHeader>
                {workspace ? (
                    <>
                        <Input
                            aria-label="Seitentitel"
                            maxLength={255}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                        <WorkspaceSelect
                            className="w-full"
                            workspaces={workspaces}
                            value={workspace}
                            onChange={setWorkspace}
                        />
                        <PagePicker
                            label="Übergeordnete Seite"
                            value={parent}
                            onChange={setParent}
                            options={[
                                { value: 'root', label: 'Oberste Ebene' },
                                ...items.map((item) => ({ label: item.title, value: String(item.id) })),
                            ]}
                        />
                    </>
                ) : (
                    <p className="text-sm">Du brauchst einen Workspace mit Schreibzugriff.</p>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    <Button variant="outline" disabled={busy} onClick={close}>
                        Abbrechen
                    </Button>
                    <Button
                        disabled={!workspace || busy || !title.trim()}
                        onClick={async () => {
                            setBusy(true);
                            try {
                                await submit({
                                    title: title.trim(),
                                    workspace_id: Number(workspace),
                                    parent_id: parent === 'root' ? null : Number(parent),
                                });
                            } catch (e) {
                                setError(e instanceof Error ? e.message : 'Umwandeln fehlgeschlagen.');
                                setBusy(false);
                            }
                        }}
                    >
                        In Seite umwandeln
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
