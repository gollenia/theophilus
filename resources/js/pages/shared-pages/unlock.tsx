import { Form, Head } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { unlock } from '@/routes/shared-pages';

export default function UnlockSharedPage({ token }: { token: string }) {
    const { t: tLib } = useTranslation('library');

    return (
        <main className="flex min-h-screen items-center justify-center bg-background px-6">
            <Head title={tLib('protected')} />
            <div className="w-full max-w-sm space-y-5">
                <LockKeyhole className="size-6 text-muted-foreground" />
                <div>
                    <h1 className="text-xl font-semibold">{tLib('protected')}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{tLib('passwordHint')}</p>
                </div>
                <Form action={unlock.url(token)} method="post" className="space-y-3">
                    {({ errors, processing }) => (
                        <>
                            <Input
                                type="password"
                                name="password"
                                autoFocus
                                autoComplete="current-password"
                                aria-label={tLib('password')}
                                required
                            />
                            {errors.password && (
                                <p role="alert" className="text-sm text-destructive">
                                    {errors.password}
                                </p>
                            )}
                            <Button type="submit" disabled={processing}>
                                {tLib('openDocument')}
                            </Button>
                        </>
                    )}
                </Form>
            </div>
        </main>
    );
}
