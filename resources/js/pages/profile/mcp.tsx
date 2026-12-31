import { Head, useForm, usePage } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceIconBadge } from '@/components/workspace/WorkspaceIcon';
import { update, personal as updatePersonal } from '@/routes/settings/mcp';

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
        <tr className="border-t border-neutral-300 dark:border-neutral-700">
            <th scope="row" className="py-2 pr-2 text-left font-medium">
                <div className="flex items-center gap-2">
                    <WorkspaceIconBadge workspace={workspace} size="lg" />
                    <span className="min-w-0 wrap-anywhere">{workspace.name}</span>
                </div>
                {!owner && <p className="mt-1 text-xs font-normal text-muted-foreground">{t('mcp.owners')}</p>}
                {!permissions.mcp_read_enabled && (
                    <p className="mt-1 text-xs font-normal text-muted-foreground">{t('mcp.requiresRead')}</p>
                )}
                {error && (
                    <p role="alert" className="mt-1 text-xs text-destructive">
                        {t('mcp.failed')}
                    </p>
                )}
            </th>
            {(['read', 'write'] as const).map((action) => {
                const field = `mcp_${action}_enabled` as const;
                return (
                    <td key={action} className="text-center">
                        <Switch
                            id={`mcp-${action}-${workspace.id}`}
                            className="align-middle"
                            aria-label={`${workspace.name} – ${t(`mcp.${action}`)}`}
                            checked={permissions[field]}
                            disabled={!owner || saving}
                            onCheckedChange={(checked) => void change(field, checked)}
                        />
                    </td>
                );
            })}
        </tr>
    );
}

type PersonalPermissions = Record<`mcp_${'tasks' | 'ideas'}_${'read' | 'create'}`, boolean>;

function PersonalAccess({ permissions }: { permissions: PersonalPermissions }) {
    const { t } = useTranslation('settings');
    const form = useForm({});
    function change(permission: keyof PersonalPermissions, enabled: boolean) {
        form.transform(() => ({ permission, enabled }));
        form.patch(updatePersonal.url(), { preserveScroll: true });
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2 className="text-base font-semibold">{t('mcp.personal')}</h2>
                </CardTitle>
                <CardDescription>{t('mcp.personalHint')}</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-neutral-300 dark:divide-neutral-700">
                {(['tasks', 'ideas'] as const).map((area) => (
                    <div key={area} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <span className="font-medium">{t(`mcp.${area}`)}</span>
                        <div className="flex flex-wrap gap-4">
                            {(['read', 'create'] as const).map((action) => {
                                const field = `mcp_${area}_${action}` as const;
                                return (
                                    <label key={field} htmlFor={field} className="flex items-center gap-2 text-sm">
                                        {t(`mcp.${action}`)}
                                        <Switch
                                            id={field}
                                            aria-label={`${t(`mcp.${area}`)} – ${t(`mcp.${action}`)}`}
                                            checked={permissions[field]}
                                            disabled={form.processing}
                                            onCheckedChange={(enabled) => change(field, enabled)}
                                        />
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                ))}
                {form.hasErrors && (
                    <p role="alert" className="text-sm text-destructive">
                        {t('mcp.failed')}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

export default function McpSettings({
    workspaces,
    personal,
}: {
    workspaces: McpWorkspace[];
    personal: PersonalPermissions;
}) {
    const { t } = useTranslation('settings');
    const { auth } = usePage<{ auth: { user: { is_admin: boolean } } }>().props;
    return (
        <SettingsPageLayout workspaces={workspaces} current="mcp" isAdmin={auth.user.is_admin}>
            <Head title={t('mcp.page')} />
            <main className="mx-auto w-full min-w-0 max-w-4xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
                <Card>
                    <CardHeader className="gap-4">
                        <CardTitle>
                            <h1 className="text-xl font-semibold">{t('mcp.title')}</h1>
                        </CardTitle>
                        <h2 id="mcp-access" className="text-base font-semibold">
                            {t('mcp.access')}
                        </h2>
                        <CardDescription>{t('mcp.hint')}</CardDescription>
                    </CardHeader>
                    <CardContent className="@container">
                        {workspaces.length ? (
                            <table className="w-full table-fixed" aria-labelledby="mcp-access">
                                <thead className="text-xs text-muted-foreground">
                                    <tr>
                                        <th scope="col" className="pb-2 text-left font-normal">
                                            {t('mcp.workspace')}
                                        </th>
                                        <th scope="col" className="w-14 pb-2 font-normal @xs:w-1/4">
                                            {t('mcp.read')}
                                        </th>
                                        <th scope="col" className="w-16 pb-2 font-normal @xs:w-1/4">
                                            {t('mcp.write')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {workspaces.map((workspace) => (
                                        <WorkspacePermissions key={workspace.id} workspace={workspace} />
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <p className="text-muted-foreground">{t('mcp.empty')}</p>
                        )}
                    </CardContent>
                    <CardFooter className="items-start gap-2 text-muted-foreground">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                        <p>{t('mcp.scope')}</p>
                    </CardFooter>
                </Card>
                <PersonalAccess permissions={personal} />
            </main>
        </SettingsPageLayout>
    );
}
