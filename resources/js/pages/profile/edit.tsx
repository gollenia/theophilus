import { Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { PasskeySettings } from '@/components/workspace/PasskeySettings';
import { ProfileAvatar } from '@/components/workspace/ProfileAvatar';
import { ProfileInformation } from '@/components/workspace/ProfileInformation';
import { ProfileLocalization } from '@/components/workspace/ProfileLocalization';
import { ProfileTaskArchive } from '@/components/workspace/ProfileTaskArchive';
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
            task_archive_days: number;
            avatar_path?: string | null;
            updated_at?: string | null;
        };
    };
    workspaces: WorkspaceSummary[];
    passkeys: { id: number; name: string; created_at: string; last_used_at: string | null }[];
}

export default function ProfileEdit({ auth, workspaces, passkeys }: ProfileEditProps) {
    const { t } = useTranslation('settings');
    return (
        <>
            <Head title={t('title')} />
            <SettingsPageLayout workspaces={workspaces} current="profile" isAdmin={auth.user.is_admin}>
                <section className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                <h1 className="text-xl font-semibold">{t('profile')}</h1>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="@container flex flex-col gap-6">
                            <Separator />
                            <ProfileAvatar user={auth.user} />
                            <Separator />
                            <ProfileInformation user={auth.user} />
                        </CardContent>
                    </Card>
                    <ProfileLocalization />
                    <ProfileTaskArchive days={auth.user.task_archive_days} />
                    <PasskeySettings passkeys={passkeys} />
                </section>
            </SettingsPageLayout>
        </>
    );
}
