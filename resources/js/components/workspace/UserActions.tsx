import { router } from '@inertiajs/react';
import { Ellipsis, Shield, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/sonner';
import { useSettingsDialog } from '@/components/workspace/settings-dialog-context';
import { SettingsRequestError, settingsRequest } from '@/components/workspace/settings-request';
import type { ManagedUser } from '@/components/workspace/UserTable';
import { update } from '@/routes/administration/users';

export function UserActions({ user }: { user: ManagedUser }) {
    const { t } = useTranslation('settings');
    const [processing, setProcessing] = useState(false);
    const dialog = useSettingsDialog();
    function change(next: { is_admin: boolean; is_active: boolean }) {
        if (dialog) {
            setProcessing(true);
            void settingsRequest(update.url(user.id), 'PATCH', next)
                .then(dialog.refresh)
                .catch((error: unknown) =>
                    toast.error(
                        error instanceof SettingsRequestError
                            ? (error.errors.is_admin?.[0] ?? error.errors.is_active?.[0] ?? t('users.failed'))
                            : t('users.failed'),
                    ),
                )
                .finally(() => setProcessing(false));
            return;
        }
        router.patch(update.url(user.id), next, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onError: (errors) => toast.error(errors.is_admin ?? errors.is_active ?? t('users.failed')),
            onHttpException: () => {
                toast.error(t('users.failed'));
            },
            onNetworkError: () => {
                toast.error(t('users.failed'));
            },
        });
    }
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={processing}
                        aria-label={t('users.actionsFor', { name: user.name })}
                    />
                }
            >
                <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-max max-w-[calc(100vw-1rem)] wrap-anywhere">
                <DropdownMenuItem onClick={() => change({ is_admin: !user.is_admin, is_active: user.is_active })}>
                    {user.is_admin ? <ShieldOff /> : <Shield />}
                    {user.is_admin ? t('users.demote') : t('users.promote')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    variant={user.is_active ? 'destructive' : 'default'}
                    onClick={() => change({ is_admin: user.is_admin, is_active: !user.is_active })}
                >
                    {user.is_active ? <UserX /> : <UserCheck />}
                    {user.is_active ? t('users.disable') : t('users.enable')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
