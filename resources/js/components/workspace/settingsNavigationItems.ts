export type SettingsPage = 'profile' | 'users' | 'mcp' | 'calendar' | 'openai' | 'smtp' | 'about';

export function settingsNavigationItems(
    isAdmin: boolean,
): { label: string; items: { id: SettingsPage; label: string }[] }[] {
    return [
        {
            label: 'Persönlich',
            items: [
                { id: 'profile', label: 'Profil und Anmeldung' },
                { id: 'calendar', label: 'Google Kalender' },
                { id: 'openai', label: 'OpenAI' },
            ],
        },
        { label: 'Workspaces', items: [{ id: 'mcp', label: 'MCP' }] },
        ...(isAdmin
            ? [
                  {
                      label: 'System',
                      items: [
                          { id: 'users' as const, label: 'Benutzerverwaltung' },
                          { id: 'smtp' as const, label: 'E-Mail' },
                      ],
                  },
              ]
            : []),
        { label: '', items: [{ id: 'about', label: 'Über' }] },
    ];
}
