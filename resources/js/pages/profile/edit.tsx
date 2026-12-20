import { Head } from '@inertiajs/react';
import { PasskeySettings } from '@/components/workspace/PasskeySettings';
import { ProfileAvatar } from '@/components/workspace/ProfileAvatar';
import { ProfileInformation } from '@/components/workspace/ProfileInformation';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';

interface ProfileEditProps {
    auth: {
        user: {
            name: string;
            first_name: string | null;
            last_name: string | null;
            email: string;
            is_admin: boolean;
            avatar_path?: string | null;
            updated_at?: string | null;
        };
    };
    workspaces: WorkspaceSummary[];
    passkeys: { id: number; name: string; created_at: string; last_used_at: string | null }[];
}

export default function ProfileEdit({ auth, workspaces, passkeys }: ProfileEditProps) {
    return (
        <>
            <Head title="Einstellungen" />
            <SettingsPageLayout workspaces={workspaces} current="profile" isAdmin={auth.user.is_admin}>
                <section className="mx-auto flex max-w-2xl flex-col gap-6 px-8 py-12">
                    <h1 className="text-2xl font-semibold">Profil und Anmeldung</h1>
                    <ProfileAvatar user={auth.user} />
                    <ProfileInformation user={auth.user} />
                    <PasskeySettings passkeys={passkeys} />
                </section>
            </SettingsPageLayout>
        </>
    );
}
