import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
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
    const { t: tLib } = useTranslation('library');

    return (
        <>
            <Head title={tLib('inbox')} />
            <WorkspaceShell workspaces={workspaces}>
                <InboxPanel items={items} selected={selected} />
            </WorkspaceShell>
        </>
    );
}
