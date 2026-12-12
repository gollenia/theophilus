import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { SettingsRequestError, settingsRequest } from '@/components/workspace/settings-request';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { status, test, update } from '@/routes/settings/smtp';

type TestStatus = 'pending' | 'sent' | 'failed' | null;
type Settings = {
    host: string;
    port: number;
    encryption: 'starttls' | 'tls';
    username: string | null;
    from_address: string;
    from_name: string;
    test_status: TestStatus;
};

export default function SmtpSettings({
    settings,
    hasPassword,
    testRecipient,
    workspaces,
}: {
    settings: Settings | null;
    hasPassword: boolean;
    testRecipient: string;
    workspaces: WorkspaceSummary[];
}) {
    const form = useForm({
        host: settings?.host ?? '',
        port: settings?.port ?? 587,
        encryption: settings?.encryption ?? 'starttls',
        username: settings?.username ?? '',
        password: '',
        from_address: settings?.from_address ?? '',
        from_name: settings?.from_name ?? 'Theophilus',
    });
    const testForm = useForm({ recipient: testRecipient });
    const dialog = useSettingsDialog();
    const [dialogProcessing, setDialogProcessing] = useState(false);
    const [testStatus, setTestStatus] = useState<TestStatus>(settings?.test_status ?? null);
    const [statusError, setStatusError] = useState('');

    useEffect(() => {
        if (testStatus !== 'pending') return;
        let cancelled = false;
        const check = async () => {
            try {
                const response = await fetch(status.url(), {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store',
                });
                if (!response.ok) throw new Error('status');
                const data: { status: TestStatus } = await response.json();
                if (!cancelled) {
                    setTestStatus(data.status);
                    setStatusError('');
                }
            } catch {
                if (!cancelled) setStatusError('Der Versandstatus konnte nicht abgerufen werden.');
            }
        };
        void check();
        const interval = window.setInterval(() => void check(), 3000);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [testStatus]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (dialog) {
            setDialogProcessing(true);
            void settingsRequest(update.url(), 'PUT', form.data)
                .then(() => {
                    form.setDefaults({ ...form.data, password: '' });
                    form.reset('password');
                    dialog.refresh();
                })
                .catch((error: unknown) => {
                    if (error instanceof SettingsRequestError && Object.keys(error.errors).length)
                        form.setError(
                            Object.fromEntries(
                                Object.entries(error.errors).map(([field, messages]) => [field, messages[0]]),
                            ),
                        );
                    else toast.error('Die SMTP-Einstellungen konnten nicht gespeichert werden.');
                })
                .finally(() => setDialogProcessing(false));
            return;
        }
        form.put(update.url(), {
            preserveScroll: true,
            onSuccess: () => {
                form.setDefaults({ ...form.data, password: '' });
                form.reset('password');
            },
        });
    }
    function sendTest(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (dialog) {
            setDialogProcessing(true);
            void settingsRequest(test.url(), 'POST', testForm.data)
                .then(() => {
                    setTestStatus('pending');
                    setStatusError('');
                })
                .catch((error: unknown) => {
                    if (error instanceof SettingsRequestError && error.errors.recipient)
                        testForm.setError('recipient', error.errors.recipient[0]);
                    else toast.error('Die Testmail konnte nicht versendet werden.');
                })
                .finally(() => setDialogProcessing(false));
            return;
        }
        testForm.post(test.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setTestStatus('pending');
                setStatusError('');
            },
        });
    }
    return (
        <SettingsPageLayout workspaces={workspaces} current="smtp" isAdmin={true}>
            <Head title="Systemeinstellungen – E-Mail" />
            <main className="mx-auto grid max-w-2xl gap-6 px-8 py-12">
                <div className="grid gap-2">
                    <h1 className="text-2xl font-semibold">E-Mail</h1>
                    <p className="text-sm text-muted-foreground">
                        Konfiguriere den SMTP-Versand für diese Theophilus-Installation.
                    </p>
                </div>
                <form onSubmit={submit} className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                        <div className="grid gap-2">
                            <Label htmlFor="smtp-host">SMTP-Server</Label>
                            <Input
                                id="smtp-host"
                                required
                                value={form.data.host}
                                onChange={(event) => form.setData('host', event.target.value)}
                                placeholder="smtp.example.com"
                            />
                            {form.errors.host && <p className="text-sm text-destructive">{form.errors.host}</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="smtp-port">Port</Label>
                            <Input
                                id="smtp-port"
                                type="number"
                                min={1}
                                max={65535}
                                required
                                value={form.data.port}
                                onChange={(event) => form.setData('port', Number(event.target.value))}
                            />
                            {form.errors.port && <p className="text-sm text-destructive">{form.errors.port}</p>}
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-encryption">Verschlüsselung</Label>
                        <Select
                            items={{ starttls: 'STARTTLS (meist Port 587)', tls: 'TLS (meist Port 465)' }}
                            value={form.data.encryption}
                            onValueChange={(value) => {
                                if (value === 'starttls' || value === 'tls') form.setData('encryption', value);
                            }}
                        >
                            <SelectTrigger id="smtp-encryption" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="starttls">STARTTLS (meist Port 587)</SelectItem>
                                <SelectItem value="tls">TLS (meist Port 465)</SelectItem>
                            </SelectContent>
                        </Select>
                        {form.errors.encryption && <p className="text-sm text-destructive">{form.errors.encryption}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-username">Benutzername</Label>
                        <Input
                            id="smtp-username"
                            autoComplete="off"
                            value={form.data.username}
                            onChange={(event) => form.setData('username', event.target.value)}
                        />
                        {form.errors.username && <p className="text-sm text-destructive">{form.errors.username}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-password">Passwort oder API-Schlüssel</Label>
                        <Input
                            id="smtp-password"
                            type="password"
                            autoComplete="new-password"
                            value={form.data.password}
                            onChange={(event) => form.setData('password', event.target.value)}
                            placeholder={hasPassword ? 'Gespeichert – leer lassen, um es beizubehalten' : ''}
                        />
                        {form.errors.password && <p className="text-sm text-destructive">{form.errors.password}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-from-address">Absenderadresse</Label>
                        <Input
                            id="smtp-from-address"
                            type="email"
                            required
                            value={form.data.from_address}
                            onChange={(event) => form.setData('from_address', event.target.value)}
                        />
                        {form.errors.from_address && (
                            <p className="text-sm text-destructive">{form.errors.from_address}</p>
                        )}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-from-name">Absendername</Label>
                        <Input
                            id="smtp-from-name"
                            required
                            value={form.data.from_name}
                            onChange={(event) => form.setData('from_name', event.target.value)}
                        />
                        {form.errors.from_name && <p className="text-sm text-destructive">{form.errors.from_name}</p>}
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <p className="text-sm text-muted-foreground" aria-live="polite">
                            {form.recentlySuccessful ? 'Einstellungen gespeichert.' : ''}
                        </p>
                        <Button type="submit" disabled={dialogProcessing || form.processing || !form.isDirty}>
                            Verbindung speichern
                        </Button>
                    </div>
                </form>
                <section className="grid gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
                    <div className="grid gap-1">
                        <h2 className="font-semibold">Testmail</h2>
                        <p className="text-sm text-muted-foreground">Die Testmail wird im Hintergrund versendet.</p>
                    </div>
                    <form className="grid gap-3" onSubmit={sendTest}>
                        <div className="grid gap-2">
                            <Label htmlFor="smtp-test-recipient">Empfängeradresse</Label>
                            <Input
                                id="smtp-test-recipient"
                                type="email"
                                required
                                value={testForm.data.recipient}
                                onChange={(event) => testForm.setData('recipient', event.target.value)}
                            />
                            {testForm.errors.recipient && (
                                <p className="text-sm text-destructive">{testForm.errors.recipient}</p>
                            )}
                        </div>
                        <div>
                            <Button
                                type="submit"
                                variant="outline"
                                disabled={!settings || form.isDirty || testForm.processing || dialogProcessing}
                            >
                                Testmail senden
                            </Button>
                        </div>
                    </form>
                    <p className="text-sm text-muted-foreground" role="status">
                        {statusError ||
                            (testStatus === 'pending'
                                ? 'Die Testmail wartet auf den Versand …'
                                : testStatus === 'sent'
                                  ? 'Der Mailserver hat die Testmail angenommen. Bitte prüfe dein Postfach.'
                                  : testStatus === 'failed'
                                    ? 'Die Testmail konnte nicht versendet werden. Bitte prüfe die SMTP-Einstellungen und das Serverprotokoll.'
                                    : '')}
                    </p>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
