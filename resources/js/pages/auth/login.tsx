import { Head, Link, useForm } from '@inertiajs/react';
import { usePasskeyVerify } from '@laravel/passkeys/react';
import { LoaderCircle } from 'lucide-react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { store as login } from '@/routes/login';
import { loginOptions, login as passkeyLogin } from '@/routes/passkey';
import { show as setupShow } from '@/routes/setup';

interface LoginForm {
    email: string;
    password: string;
    remember: boolean;
}

export default function Login({ setupAvailable }: { setupAvailable: boolean }) {
    const { t } = useTranslation('access');

    const { data, errors, processing, post, reset, setData, transform } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: false,
    });
    const passkey = usePasskeyVerify({
        autofill: true,
        remember: data.remember,
        routes: { options: loginOptions.url(), submit: passkeyLogin.url() },
        onSuccess: (response) => {
            if (response.redirect) window.location.assign(response.redirect);
        },
    });

    function submit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        const formData = new FormData(event.currentTarget);
        transform(() => ({
            email: String(formData.get('email') ?? ''),
            password: String(formData.get('password') ?? ''),
            remember: formData.has('remember'),
        }));

        post(login.url(), {
            onFinish: () => reset('password'),
        });
    }

    return (
        <>
            <Head title={t('login')} />

            <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
                <Card className="w-full max-w-sm border border-border">
                    <CardHeader className="gap-1.5 pb-5">
                        <div className="space-y-1">
                            <CardTitle>{t('login')}</CardTitle>
                            <CardDescription>{t('loginHint')}</CardDescription>
                        </div>
                    </CardHeader>

                    <CardContent>
                        <form action={login.url()} className="grid gap-5" method="post" onSubmit={submit}>
                            <div className="grid gap-2">
                                <Label htmlFor="email">{t('email')}</Label>
                                <Input
                                    autoComplete="username webauthn"
                                    autoFocus
                                    id="email"
                                    name="email"
                                    onChange={(event) => setData('email', event.target.value)}
                                    placeholder={t('emailExample')}
                                    required
                                    type="email"
                                    value={data.email}
                                />
                                {errors.email && <p className="text-sm text-red-600">{errors.email}</p>}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password">{t('password')}</Label>
                                <Input
                                    autoComplete="current-password"
                                    id="password"
                                    name="password"
                                    onChange={(event) => setData('password', event.target.value)}
                                    required
                                    type="password"
                                    value={data.password}
                                />
                                {errors.password && <p className="text-sm text-red-600">{errors.password}</p>}
                            </div>

                            <Label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                                <input
                                    checked={data.remember}
                                    className="size-4 rounded border-input accent-primary"
                                    name="remember"
                                    onChange={(event) => setData('remember', event.target.checked)}
                                    type="checkbox"
                                />
                                {t('remember')}
                            </Label>

                            <Button className="h-10 w-full" disabled={processing} type="submit">
                                {processing && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                                {t('login')}
                            </Button>
                        </form>
                        <div className="mt-4 grid gap-2">
                            {setupAvailable && (
                                <Link
                                    className="text-center text-sm text-muted-foreground underline"
                                    href={setupShow()}
                                >
                                    {t('setupLink')}
                                </Link>
                            )}
                            <Button
                                className="w-full"
                                disabled={!passkey.isSupported || passkey.isLoading}
                                onClick={() => void passkey.verify()}
                                type="button"
                                variant="outline"
                            >
                                {passkey.isLoading ? t('verifying') : t('passkey')}
                            </Button>
                            {passkey.error && (
                                <p className="text-sm text-destructive" role="alert">
                                    {t('passkeyFailed')}
                                </p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </main>
        </>
    );
}
