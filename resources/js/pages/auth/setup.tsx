import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/setup';

export default function Setup() {
    const { t } = useTranslation('access');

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
            <Head title={t('setup')} />
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle>{t('admin')}</CardTitle>
                    <CardDescription>{t('adminHint')}</CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="grid gap-4" onSubmit={submit}>
                        {(
                            [
                                ['token', t('token'), 'password'],
                                ['name', t('name'), 'text'],
                                ['first_name', t('firstName'), 'text'],
                                ['last_name', t('lastName'), 'text'],
                                ['email', t('email'), 'email'],
                                ['password', t('password'), 'password'],
                                ['password_confirmation', t('confirm'), 'password'],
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
                            {t('complete')}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </main>
    );
}
