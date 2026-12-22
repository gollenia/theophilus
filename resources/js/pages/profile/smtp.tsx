import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    test_error: string | null;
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
    const { t } = useTranslation('settings');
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
    const [testError, setTestError] = useState(settings?.test_error);
    const [statusError, setStatusError] = useState(false);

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
                const data: { status: TestStatus; error: string | null } = await response.json();
                if (!cancelled) {
                    setTestError(data.error);
                    setTestStatus(data.status);
                    setStatusError(false);
                }
            } catch {
                if (!cancelled) setStatusError(true);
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
                    else toast.error(t('smtp.saveFailed'));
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
                    setTestError(null);
                    setTestStatus('pending');
                    setStatusError(false);
                })
                .catch((error: unknown) => {
                    if (error instanceof SettingsRequestError && error.errors.recipient)
                        testForm.setError('recipient', error.errors.recipient[0]);
                    else toast.error(t('smtp.sendFailed'));
                })
                .finally(() => setDialogProcessing(false));
            return;
        }
        testForm.post(test.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setTestStatus('pending');
                setStatusError(false);
            },
        });
    }
    return (
        <SettingsPageLayout workspaces={workspaces} current="smtp" isAdmin={true}>
            <Head title={t('smtp.page')} />
            <main className="mx-auto grid max-w-2xl gap-6 px-8 py-12">
                <div className="grid gap-2">
                    <h1 className="text-2xl font-semibold">{t('smtp.title')}</h1>
                    <p className="text-sm text-muted-foreground">{t('smtp.hint')}</p>
                </div>
                <form onSubmit={submit} className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                        <div className="grid gap-2">
                            <Label htmlFor="smtp-host">{t('smtp.server')}</Label>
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
                            <Label htmlFor="smtp-port">{t('smtp.port')}</Label>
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
                        <Label htmlFor="smtp-encryption">{t('smtp.encryption')}</Label>
                        <Select
                            items={{ starttls: t('smtp.starttls'), tls: t('smtp.tls') }}
                            value={form.data.encryption}
                            onValueChange={(value) => {
                                if (value === 'starttls' || value === 'tls') form.setData('encryption', value);
                            }}
                        >
                            <SelectTrigger id="smtp-encryption" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="starttls">{t('smtp.starttls')}</SelectItem>
                                <SelectItem value="tls">{t('smtp.tls')}</SelectItem>
                            </SelectContent>
                        </Select>
                        {form.errors.encryption && <p className="text-sm text-destructive">{form.errors.encryption}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-username">{t('smtp.username')}</Label>
                        <Input
                            id="smtp-username"
                            autoComplete="off"
                            value={form.data.username}
                            onChange={(event) => form.setData('username', event.target.value)}
                        />
                        {form.errors.username && <p className="text-sm text-destructive">{form.errors.username}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-password">{t('smtp.password')}</Label>
                        <Input
                            id="smtp-password"
                            type="password"
                            autoComplete="new-password"
                            value={form.data.password}
                            onChange={(event) => form.setData('password', event.target.value)}
                            placeholder={hasPassword ? t('smtp.keep') : ''}
                        />
                        {form.errors.password && <p className="text-sm text-destructive">{form.errors.password}</p>}
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="smtp-from-address">{t('smtp.address')}</Label>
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
                        <Label htmlFor="smtp-from-name">{t('smtp.name')}</Label>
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
                            {form.recentlySuccessful ? t('smtp.saved') : ''}
                        </p>
                        <Button type="submit" disabled={dialogProcessing || form.processing || !form.isDirty}>
                            {t('smtp.save')}
                        </Button>
                    </div>
                </form>
                <section className="grid gap-4 border-t border-neutral-300 pt-6 dark:border-neutral-700">
                    <div className="grid gap-1">
                        <h2 className="font-semibold">{t('smtp.test')}</h2>
                        <p className="text-sm text-muted-foreground">{t('smtp.testHint')}</p>
                    </div>
                    <form className="grid gap-3" onSubmit={sendTest}>
                        <div className="grid gap-2">
                            <Label htmlFor="smtp-test-recipient">{t('smtp.recipient')}</Label>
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
                                {t('smtp.send')}
                            </Button>
                        </div>
                    </form>
                    <p className="text-sm text-muted-foreground" role="status">
                        {statusError ? (
                            t('smtp.statusFailed')
                        ) : testStatus === 'pending' ? (
                            t('smtp.pending')
                        ) : testStatus === 'sent' ? (
                            t('smtp.accepted')
                        ) : testStatus === 'failed' ? (
                            testError ? (
                                <span className="block wrap-anywhere text-destructive">
                                    {t('smtp.sendFailed')} <code dir="ltr">{testError}</code>
                                </span>
                            ) : (
                                t('smtp.failed')
                            )
                        ) : (
                            ''
                        )}
                    </p>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
