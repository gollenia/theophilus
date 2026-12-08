import { Head, Link, router, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsNavigation } from '@/components/workspace/SettingsNavigation';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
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
    return (
        <WorkspaceShell workspaces={workspaces}>
            <Head title="Einstellungen – Google Kalender" />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">Einstellungen</h1>
                <SettingsNavigation current="calendar" isAdmin={auth.user.is_admin} />
                <Card>
                    <CardHeader>
                        <CardTitle>Google Kalender</CardTitle>
                        <CardDescription>
                            Verbinde dein eigenes Google-Konto, um deine Kalender anzuzeigen und Termine zu erstellen.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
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
                                    <Button render={<Link href={calendarIndex()} />}>Kalender öffnen</Button>
                                    <Button variant="outline" onClick={() => router.delete(disconnect.url())}>
                                        Verbindung trennen
                                    </Button>
                                </div>
                            </>
                        ) : configured ? (
                            <Button render={<a href={connect.url()}>Mit Google verbinden</a>} />
                        ) : (
                            <Button disabled>Mit Google verbinden</Button>
                        )}
                    </CardContent>
                </Card>
            </main>
        </WorkspaceShell>
    );
}
