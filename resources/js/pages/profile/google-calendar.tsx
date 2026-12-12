import { Head, router, usePage } from '@inertiajs/react';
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
    const { auth, errors } = usePage<{ auth: { user: { is_admin: boolean } }; errors: { google_calendar?: string } }>()
        .props;
    const dialog = useSettingsDialog();
    return (
        <SettingsPageLayout workspaces={workspaces} current="calendar" isAdmin={auth.user.is_admin}>
            <Head title="Einstellungen – Google Kalender" />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">Google Kalender</h1>

                <section className="grid gap-4">
                    <div className="grid gap-1">
                        <p className="text-sm text-muted-foreground">
                            Verbinde dein eigenes Google-Konto, um deine Kalender anzuzeigen und Termine zu erstellen.
                        </p>
                    </div>
                    <div className="space-y-4">
                        {errors.google_calendar && (
                            <p role="alert" className="text-sm text-destructive">
                                {errors.google_calendar}
                            </p>
                        )}
                        {!configured && (
                            <p className="text-sm text-muted-foreground">
                                Die Google-Verbindung ist noch nicht eingerichtet. Ein Administrator muss die
                                Google-Client-ID und das Client-Secret konfigurieren. Die autorisierte
                                Weiterleitungs-URI lautet: <code className="break-all">{redirectUri}</code>
                            </p>
                        )}
                        {connected ? (
                            <>
                                <p className="text-sm">Dein Google-Konto ist verbunden.</p>
                                <div className="flex flex-wrap gap-2">
                                    <Button render={<a href={calendarIndex.url()} target="_top" />}>
                                        Kalender öffnen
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
                                                      .catch(() =>
                                                          toast.error('Die Verbindung konnte nicht getrennt werden.'),
                                                      )
                                                : router.delete(disconnect.url())
                                        }
                                    >
                                        Verbindung trennen
                                    </Button>
                                </div>
                            </>
                        ) : configured ? (
                            <Button
                                render={
                                    <a href={connect.url()} target="_top">
                                        Mit Google verbinden
                                    </a>
                                }
                            />
                        ) : (
                            <Button disabled>Mit Google verbinden</Button>
                        )}
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
