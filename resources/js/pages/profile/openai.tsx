import { Head, router, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { destroy, update } from '@/routes/settings/openai';

export default function OpenAiSettings({
    configured,
    workspaces,
}: {
    configured: boolean;
    workspaces: WorkspaceSummary[];
}) {
    const { auth } = usePage<{ auth: { user: { is_admin: boolean } } }>().props;
    const form = useForm({ api_key: '' });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.put(update.url(), { preserveScroll: true, onSuccess: () => form.reset('api_key') });
    }
    return (
        <SettingsPageLayout workspaces={workspaces} current="openai" isAdmin={auth.user.is_admin}>
            <Head title="Einstellungen – OpenAI" />
            <main className="mx-auto grid max-w-4xl gap-6 px-8 py-12">
                <h1 className="text-2xl font-semibold">OpenAI</h1>

                <section className="grid gap-4">
                    <div className="grid gap-1">
                        <p className="text-sm text-muted-foreground">
                            Hinterlege deinen persönlichen API-Schlüssel für Audiotranskriptionen. Die Nutzung wird über
                            dein OpenAI-Konto abgerechnet.
                        </p>
                    </div>
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            {configured
                                ? 'Ein Schlüssel ist gespeichert. Du kannst ihn ersetzen oder entfernen.'
                                : 'Es ist noch kein Schlüssel gespeichert.'}{' '}
                            Der Schlüssel wird verschlüsselt gespeichert und nicht erneut angezeigt.
                        </p>
                        <form onSubmit={submit} className="space-y-3">
                            <Label htmlFor="openai-api-key">API-Schlüssel</Label>
                            <Input
                                id="openai-api-key"
                                type="password"
                                autoComplete="new-password"
                                placeholder="sk-…"
                                value={form.data.api_key}
                                onChange={(event) => form.setData('api_key', event.target.value)}
                            />
                            {form.errors.api_key && (
                                <p role="alert" className="text-sm text-destructive">
                                    {form.errors.api_key}
                                </p>
                            )}
                            <div className="flex gap-2">
                                <Button type="submit" disabled={form.processing || !form.data.api_key.trim()}>
                                    Schlüssel speichern
                                </Button>
                                {configured && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={form.processing}
                                        onClick={() => router.delete(destroy.url(), { preserveScroll: true })}
                                    >
                                        Entfernen
                                    </Button>
                                )}
                            </div>
                        </form>
                    </div>
                </section>
            </main>
        </SettingsPageLayout>
    );
}
