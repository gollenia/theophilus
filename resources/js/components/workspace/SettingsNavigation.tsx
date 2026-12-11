import { Link } from '@inertiajs/react';
import { index as administrationUsers } from '@/routes/administration/users';
import { edit as profileEdit } from '@/routes/profile';
import { index as calendarSettings } from '@/routes/settings/google-calendar';
import { index as mcpSettings } from '@/routes/settings/mcp';
import { index as openAiSettings } from '@/routes/settings/openai';

export function SettingsNavigation({
    current,
    isAdmin,
}: {
    current: 'profile' | 'users' | 'mcp' | 'calendar' | 'openai';
    isAdmin: boolean;
}) {
    const linkClass = (active: boolean) =>
        `rounded-md px-3 py-2 text-sm ${active ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`;

    if (current === 'users' && isAdmin) {
        return (
            <nav aria-label="Systemeinstellungen" className="flex flex-wrap gap-1 border-b pb-3">
                <Link aria-current="page" className={linkClass(true)} href={administrationUsers()}>
                    Benutzerverwaltung
                </Link>
            </nav>
        );
    }

    return (
        <nav aria-label="Einstellungen" className="flex flex-wrap gap-1 border-b pb-3">
            <Link
                aria-current={current === 'profile' ? 'page' : undefined}
                className={linkClass(current === 'profile')}
                href={profileEdit()}
            >
                Profil und Anmeldung
            </Link>
            <Link
                aria-current={current === 'calendar' ? 'page' : undefined}
                className={linkClass(current === 'calendar')}
                href={calendarSettings()}
            >
                Google Kalender
            </Link>
            <Link
                aria-current={current === 'openai' ? 'page' : undefined}
                className={linkClass(current === 'openai')}
                href={openAiSettings()}
            >
                OpenAI
            </Link>
            <Link
                aria-current={current === 'mcp' ? 'page' : undefined}
                className={linkClass(current === 'mcp')}
                href={mcpSettings()}
            >
                MCP
            </Link>
        </nav>
    );
}
