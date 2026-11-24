import { Form, Head } from '@inertiajs/react';

import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { update as updateProfileInformation } from '@/routes/user-profile-information';

interface ProfileEditProps {
    auth: {
        user: {
            name: string;
            email: string;
        };
    };
    workspaces: WorkspaceSummary[];
}

export default function ProfileEdit({ auth, workspaces }: ProfileEditProps) {
    const updateProfile = updateProfileInformation();

    return (
        <>
            <Head title="Profil" />

            <WorkspaceShell workspaces={workspaces}>
                <section className="mx-auto flex min-h-[calc(100svh-3.5rem)] max-w-2xl items-center px-8 py-12">
                    <Card className="w-full">
                        <CardHeader>
                            <CardTitle>Profil</CardTitle>
                            <CardDescription>Aktualisiere deinen Namen und deine E-Mail-Adresse.</CardDescription>
                        </CardHeader>
                        <Form action={updateProfile.url} method={updateProfile.method}>
                            {({ errors, processing, recentlySuccessful }) => (
                                <>
                                    <CardContent className="grid gap-5">
                                        <div className="grid gap-2">
                                            <Label htmlFor="name">Name</Label>
                                            <Input defaultValue={auth.user.name} id="name" name="name" required />
                                            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="email">E-Mail-Adresse</Label>
                                            <Input defaultValue={auth.user.email} id="email" name="email" required type="email" />
                                            {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                                        </div>
                                    </CardContent>
                                    <CardFooter className="justify-between gap-4">
                                        <p aria-live="polite" className="text-sm text-muted-foreground">
                                            {recentlySuccessful ? 'Profil gespeichert.' : ''}
                                        </p>
                                        <Button disabled={processing} type="submit">
                                            Speichern
                                        </Button>
                                    </CardFooter>
                                </>
                            )}
                        </Form>
                    </Card>
                </section>
            </WorkspaceShell>
        </>
    );
}
