import { router } from '@inertiajs/react';
import { Ellipsis, Shield, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/sonner';
import type { ManagedUser } from '@/components/workspace/UserTable';
import { update } from '@/routes/administration/users';

export function UserActions({ user }: { user: ManagedUser }) {
    const [processing, setProcessing] = useState(false);
    function change(next: { is_admin: boolean; is_active: boolean }) {
        router.patch(update.url(user.id), next, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onError: (errors) =>
                toast.error(errors.is_admin ?? errors.is_active ?? 'Der Benutzer konnte nicht geändert werden.'),
            onHttpException: () => {
                toast.error('Der Benutzer konnte nicht geändert werden.');
            },
            onNetworkError: () => {
                toast.error('Der Benutzer konnte nicht geändert werden.');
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
                        aria-label={`Aktionen für ${user.name}`}
                    />
                }
            >
                <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => change({ is_admin: !user.is_admin, is_active: user.is_active })}>
                    {user.is_admin ? <ShieldOff /> : <Shield />}
                    {user.is_admin ? 'Administratorrechte entfernen' : 'Zum Administrator machen'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    variant={user.is_active ? 'destructive' : 'default'}
                    onClick={() => change({ is_admin: user.is_admin, is_active: !user.is_active })}
                >
                    {user.is_active ? <UserX /> : <UserCheck />}
                    {user.is_active ? 'Deaktivieren' : 'Aktivieren'}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
