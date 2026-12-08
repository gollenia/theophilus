import { Head } from '@inertiajs/react';
import { type InboxItem, InboxPanel } from '@/components/inbox/InboxPanel';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';

export default function InboxIndex({
    items,
    selected,
    workspaces,
}: {
    items: InboxItem[];
    selected: InboxItem | null;
    workspaces: WorkspaceSummary[];
}) {
    return (
        <>
            <Head title="Posteingang" />
            <WorkspaceShell workspaces={workspaces}>
                <InboxPanel items={items} selected={selected} />
            </WorkspaceShell>
        </>
    );
}
