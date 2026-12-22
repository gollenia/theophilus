import { Link } from '@inertiajs/react';
import { Bot, CalendarDays, Info, KeyRound, Mail, UserRound, UsersRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { type SettingsPage, settingsNavigationItems } from '@/components/workspace/settingsNavigationItems';
import { index as administrationUsers } from '@/routes/administration/users';
import { edit as profileEdit } from '@/routes/profile';
import { about as settingsAbout } from '@/routes/settings';
import { index as calendarSettings } from '@/routes/settings/google-calendar';
import { index as mcpSettings } from '@/routes/settings/mcp';
import { index as openAiSettings } from '@/routes/settings/openai';
import { index as smtpSettings } from '@/routes/settings/smtp';

const links: Record<SettingsPage, () => { url: string; method: 'get' }> = {
    profile: profileEdit,
    calendar: calendarSettings,
    openai: openAiSettings,
    mcp: mcpSettings,
    users: administrationUsers,
    smtp: smtpSettings,
    about: settingsAbout,
};
const icons = {
    profile: UserRound,
    calendar: CalendarDays,
    openai: KeyRound,
    mcp: Bot,
    users: UsersRound,
    smtp: Mail,
    about: Info,
};

export type { SettingsPage };
export function settingsNavigationUrl(page: SettingsPage): string {
    return links[page]().url;
}

export function SettingsNavigation({
    current,
    isAdmin,
    onSelect,
}: {
    current: SettingsPage;
    isAdmin: boolean;
    onSelect?: (page: SettingsPage) => void;
}) {
    const { t } = useTranslation('settings');
    return (
        <nav aria-label={t('title')} className="space-y-5">
            {settingsNavigationItems(isAdmin).map((section) => (
                <div key={section.labelKey ?? section.items[0].id} className="space-y-1">
                    {section.labelKey && (
                        <p className="px-2 text-xs font-medium text-muted-foreground">{t(section.labelKey)}</p>
                    )}
                    {section.items.map((item) => {
                        const Icon = icons[item.id];
                        return (
                            <Link
                                key={item.id}
                                replace
                                aria-current={current === item.id ? 'page' : undefined}
                                className={`flex items-center gap-2 rounded-md px-2 py-2 text-sm ${current === item.id ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}
                                href={links[item.id]()}
                                onClick={
                                    onSelect
                                        ? (event) => {
                                              event.preventDefault();
                                              onSelect(item.id);
                                          }
                                        : undefined
                                }
                            >
                                <Icon aria-hidden="true" className="size-4 shrink-0" />
                                {t(item.labelKey)}
                            </Link>
                        );
                    })}
                </div>
            ))}
        </nav>
    );
}
