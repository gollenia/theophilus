import { Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui/switch';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { update } from '@/routes/settings/mcp';

type McpWorkspace = WorkspaceSummary & { mcp_read_enabled: boolean; mcp_write_enabled: boolean };

function WorkspacePermissions({ workspace }: { workspace: McpWorkspace }) {
    const { t } = useTranslation('settings');
    const [permissions, setPermissions] = useState({
        mcp_read_enabled: workspace.mcp_read_enabled,
        mcp_write_enabled: workspace.mcp_write_enabled,
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);
    const owner = workspace.role === 'owner';
    async function change(field: keyof typeof permissions, checked: boolean) {
        const previous = permissions;
        const next = { ...permissions, [field]: checked };
        setPermissions(next);
        setSaving(true);
        setError(false);
        const fail = () => {
            setPermissions(previous);
            setError(true);
        };
        try {
            const response = await fetch(update.url(workspace), {
                method: 'PUT',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: JSON.stringify(next),
                keepalive: true,
            });
            if (!response.ok || new URL(response.url).pathname === '/login') fail();
        } catch {
            fail();
        } finally {
            setSaving(false);
        }
    }
    return (
        <div className="space-y-4 border-t py-5 first:border-t-0">
            <div className="flex items-center gap-3">
                <WorkspaceIcon workspace={workspace} className="size-6 shrink-0 object-contain text-center text-xl" />
                <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{workspace.name}</p>
                    {!owner && <p className="text-sm text-muted-foreground">{t('mcp.owners')}</p>}
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={`mcp-read-${workspace.id}`} className="flex items-center justify-between gap-3 text-sm">
                    <span>{t('mcp.read')}</span>
                    <Switch
                        id={`mcp-read-${workspace.id}`}
                        checked={permissions.mcp_read_enabled}
                        disabled={!owner || saving}
                        onCheckedChange={(checked) => void change('mcp_read_enabled', checked)}
                    />
                </label>
                <label
                    htmlFor={`mcp-write-${workspace.id}`}
                    className="flex items-center justify-between gap-3 text-sm"
                >
                    <span>{t('mcp.write')}</span>
                    <Switch
                        id={`mcp-write-${workspace.id}`}
                        checked={permissions.mcp_write_enabled}
                        disabled={!owner || saving}
                        onCheckedChange={(checked) => void change('mcp_write_enabled', checked)}
                    />
                </label>
            </div>
            {!permissions.mcp_read_enabled && <p className="text-sm text-muted-foreground">{t('mcp.requiresRead')}</p>}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {t('mcp.failed')}
                </p>
            )}
        </div>
    );
}

export default function McpSettings({ workspaces }: { workspaces: McpWorkspace[] }) {
    const { t } = useTranslation('settings');
    const { auth } = usePage<{ auth: { user: { is_admin: boolean } } }>().props;
    return (
        <SettingsPageLayout workspaces={workspaces} current="mcp" isAdmin={auth.user.is_admin}>
            <Head title={t('mcp.page')} />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">{t('mcp.title')}</h1>

                <section className="grid gap-4">
                    <div className="grid gap-1">
                        <h2 className="font-semibold">{t('mcp.access')}</h2>
                        <p className="text-sm text-muted-foreground">{t('mcp.hint')}</p>
                    </div>
                    <div>
                        {workspaces.length ? (
                            workspaces.map((workspace) => (
                                <WorkspacePermissions key={workspace.id} workspace={workspace} />
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground">{t('mcp.empty')}</p>
                        )}
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
