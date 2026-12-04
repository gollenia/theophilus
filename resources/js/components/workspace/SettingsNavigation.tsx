import { Link } from '@inertiajs/react';
import { index as administrationUsers } from '@/routes/administration/users';
import { edit as profileEdit } from '@/routes/profile';

export function SettingsNavigation({ current, isAdmin }: { current: 'profile' | 'users'; isAdmin: boolean }) {
    const linkClass = (active: boolean) =>
        `rounded-md px-3 py-2 text-sm ${active ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`;

    return (
        <nav aria-label="Einstellungen" className="flex flex-wrap gap-1 border-b pb-3">
            <Link
                aria-current={current === 'profile' ? 'page' : undefined}
                className={linkClass(current === 'profile')}
                href={profileEdit()}
            >
                Profil und Anmeldung
            </Link>
            {isAdmin && (
                <Link
                    aria-current={current === 'users' ? 'page' : undefined}
                    className={linkClass(current === 'users')}
                    href={administrationUsers()}
                >
                    Benutzerverwaltung
                </Link>
            )}
        </nav>
    );
}
