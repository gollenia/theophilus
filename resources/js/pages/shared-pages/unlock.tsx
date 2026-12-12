import { Form, Head } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { unlock } from '@/routes/shared-pages';

export default function UnlockSharedPage({ token }: { token: string }) {
    return (
        <main className="flex min-h-screen items-center justify-center bg-background px-6">
            <Head title="Geschütztes Dokument" />
            <div className="w-full max-w-sm space-y-5">
                <LockKeyhole className="size-6 text-muted-foreground" />
                <div>
                    <h1 className="text-xl font-semibold">Geschütztes Dokument</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Gib das Passwort ein, um das Dokument anzusehen.
                    </p>
                </div>
                <Form action={unlock.url(token)} method="post" className="space-y-3">
                    {({ errors, processing }) => (
                        <>
                            <Input
                                type="password"
                                name="password"
                                autoFocus
                                autoComplete="current-password"
                                aria-label="Passwort"
                                required
                            />
                            {errors.password && (
                                <p role="alert" className="text-sm text-destructive">
                                    {errors.password}
                                </p>
                            )}
                            <Button type="submit" disabled={processing}>
                                Dokument öffnen
                            </Button>
                        </>
                    )}
                </Form>
            </div>
        </main>
    );
}
