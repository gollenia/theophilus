export type SettingsPage = 'profile' | 'users' | 'mcp' | 'calendar' | 'openai' | 'smtp' | 'about';

export function settingsNavigationItems(isAdmin: boolean) {
    return [
        {
            labelKey: 'personal',
            items: [
                { id: 'profile', labelKey: 'profile' },
                { id: 'calendar', labelKey: 'calendar.title' },
                { id: 'openai', labelKey: 'openai.title' },
            ],
        },
        { labelKey: 'workspaces', items: [{ id: 'mcp', labelKey: 'mcp.title' }] },
        ...(isAdmin
            ? [
                  {
                      labelKey: 'system',
                      items: [
                          { id: 'users', labelKey: 'users.title' },
                          { id: 'smtp', labelKey: 'smtp.title' },
                      ],
                  } as const,
              ]
            : []),
        { labelKey: null, items: [{ id: 'about', labelKey: 'about.title' }] },
    ] as const;
}
