import { Head, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { update } from '@/routes/settings/mcp';

type McpWorkspace = WorkspaceSummary & { mcp_read_enabled: boolean; mcp_write_enabled: boolean };

function WorkspacePermissions({ workspace }: { workspace: McpWorkspace }) {
    const form = useForm({
        mcp_read_enabled: workspace.mcp_read_enabled,
        mcp_write_enabled: workspace.mcp_write_enabled,
    });
    const owner = workspace.role === 'owner';
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.put(update.url(workspace), { preserveScroll: true, onSuccess: () => form.setDefaults() });
    }
    return (
        <form onSubmit={submit} className="space-y-4 border-t py-5 first:border-t-0">
            <div className="flex items-center gap-3">
                <WorkspaceIcon workspace={workspace} className="size-6 shrink-0 object-contain text-center text-xl" />
                <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{workspace.name}</p>
                    {!owner && (
                        <p className="text-sm text-muted-foreground">Nur Eigentümer können diese Freigaben ändern.</p>
                    )}
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <label
                    htmlFor={`mcp-read-${workspace.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                    <span>Lesen erlauben</span>
                    <Switch
                        id={`mcp-read-${workspace.id}`}
                        checked={form.data.mcp_read_enabled}
                        disabled={!owner || form.processing}
                        onCheckedChange={(checked) => form.setData('mcp_read_enabled', checked)}
                    />
                </label>
                <label
                    htmlFor={`mcp-write-${workspace.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"
                >
                    <span>Schreiben erlauben</span>
                    <Switch
                        id={`mcp-write-${workspace.id}`}
                        checked={form.data.mcp_write_enabled}
                        disabled={!owner || form.processing}
                        onCheckedChange={(checked) => form.setData('mcp_write_enabled', checked)}
                    />
                </label>
            </div>
            {!form.data.mcp_read_enabled && (
                <p className="text-sm text-muted-foreground">Ohne Lesezugriff ist auch Schreiben gesperrt.</p>
            )}
            {owner && (
                <Button type="submit" variant="outline" disabled={form.processing || !form.isDirty}>
                    Speichern
                </Button>
            )}
            {(form.errors.mcp_read_enabled || form.errors.mcp_write_enabled) && (
                <p role="alert" className="text-sm text-destructive">
                    {form.errors.mcp_read_enabled || form.errors.mcp_write_enabled}
                </p>
            )}
        </form>
    );
}

export default function McpSettings({ workspaces }: { workspaces: McpWorkspace[] }) {
    const { auth } = usePage<{ auth: { user: { is_admin: boolean } } }>().props;
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Head title="Einstellungen – MCP" />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">Einstellungen</h1>
                <SettingsNavigation current="mcp" isAdmin={auth.user.is_admin} />
                <Card>
                    <CardHeader>
                        <CardTitle>MCP-Zugriff</CardTitle>
                        <CardDescription>
                            Diese Einstellungen gelten für alle MCP-Verbindungen und alle Benutzer des jeweiligen
                            Workspaces. Die üblichen Benutzerrechte gelten weiterhin.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {workspaces.length ? (
                            workspaces.map((workspace) => (
                                <WorkspacePermissions key={workspace.id} workspace={workspace} />
                            ))
                        ) : (
                            <p className="text-sm text-muted-foreground">Keine Workspaces vorhanden.</p>
                        )}
                    </CardContent>
                </Card>
            </main>
        </WorkspaceShell>
    );
}
