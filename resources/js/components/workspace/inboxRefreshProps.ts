export const inboxSidebarRefreshProps = [
    'inboxUnreadCount',
    'inboxLatestUnreadId',
    'sharedArticles',
    'sharedWorkspaces',
    'ownedWorkspaces',
];

export const inboxPageRefreshProps = [...inboxSidebarRefreshProps, 'items', 'selected'];
