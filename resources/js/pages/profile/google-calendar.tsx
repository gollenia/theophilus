import { Head, router, usePage } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { settingsRequest } from '@/components/workspace/settings-request';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { index as calendarIndex } from '@/routes/google-calendar';
import { connect, disconnect } from '@/routes/settings/google-calendar';

export default function GoogleCalendarSettings({
    configured,
    connected,
    redirectUri,
    workspaces,
}: {
    configured: boolean;
    connected: boolean;
    redirectUri: string;
    workspaces: WorkspaceSummary[];
}) {
    const { t } = useTranslation('settings');
    const { auth, errors } = usePage<{ auth: { user: { is_admin: boolean } }; errors: { google_calendar?: string } }>()
        .props;
    const dialog = useSettingsDialog();
    return (
        <SettingsPageLayout workspaces={workspaces} current="calendar" isAdmin={auth.user.is_admin}>
            <Head title={t('calendar.page')} />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">{t('calendar.title')}</h1>

                <section className="grid gap-4">
                    <div className="grid gap-1">
                        <p className="text-sm text-muted-foreground">{t('calendar.hint')}</p>
                    </div>
                    <div className="space-y-4">
                        {errors.google_calendar && (
                            <p role="alert" className="text-sm text-destructive">
                                {errors.google_calendar}
                            </p>
                        )}
                        {!configured && (
                            <p className="text-sm text-muted-foreground">
                                {t('calendar.setup')} <code className="break-all">{redirectUri}</code>
                            </p>
                        )}
                        {connected ? (
                            <>
                                <p className="text-sm">{t('calendar.connected')}</p>
                                <div className="flex flex-wrap gap-2">
                                    <Button render={<a href={calendarIndex.url()} target="_top" />}>
                                        {t('calendar.open')}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            dialog
                                                ? void settingsRequest(disconnect.url(), 'DELETE')
                                                      .then(() => {
                                                          dialog.refresh();
                                                          router.reload({ only: ['googleCalendarConnected'] });
                                                      })
                                                      .catch(() => toast.error(t('calendar.failed')))
                                                : router.delete(disconnect.url())
                                        }
                                    >
                                        {t('calendar.disconnect')}
                                    </Button>
                                </div>
                            </>
                        ) : configured ? (
                            <Button
                                render={
                                    <a href={connect.url()} target="_top">
                                        {t('calendar.connect')}
                                    </a>
                                }
                            />
                        ) : (
                            <Button disabled>{t('calendar.connect')}</Button>
                        )}
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
