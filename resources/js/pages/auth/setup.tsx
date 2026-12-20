import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/setup';

export default function Setup() {
    const form = useForm({
        token: '',
        name: '',
        first_name: '',
        last_name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post(store.url(), { onFinish: () => form.reset('token', 'password', 'password_confirmation') });
    }

    return (
        <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
            <Head title="Einrichtung" />
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle>Administrator einrichten</CardTitle>
                    <CardDescription>
                        Erstelle das erste Administratorkonto mit dem Einrichtungsschlüssel aus der Serverkonfiguration.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="grid gap-4" onSubmit={submit}>
                        {(
                            [
                                ['token', 'Einrichtungsschlüssel', 'password'],
                                ['name', 'Anzeigename', 'text'],
                                ['first_name', 'Vorname (optional)', 'text'],
                                ['last_name', 'Nachname (optional)', 'text'],
                                ['email', 'E-Mail-Adresse', 'email'],
                                ['password', 'Passwort', 'password'],
                                ['password_confirmation', 'Passwort bestätigen', 'password'],
                            ] as const
                        ).map(([field, label, type]) => (
                            <div className="grid gap-2" key={field}>
                                <Label htmlFor={field}>{label}</Label>
                                <Input
                                    id={field}
                                    type={type}
                                    required={field !== 'first_name' && field !== 'last_name'}
                                    value={form.data[field]}
                                    onChange={(event) => form.setData(field, event.target.value)}
                                />
                                {form.errors[field] && <p className="text-sm text-destructive">{form.errors[field]}</p>}
                            </div>
                        ))}
                        <Button disabled={form.processing} type="submit">
                            Einrichtung abschließen
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </main>
    );
}
