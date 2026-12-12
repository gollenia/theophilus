export type RecentLucideIcon = { name: string; color: string | null };

const storageKey = 'recent-lucide-icons';
const historyLimit = 24;

export function readRecentLucideIcons(storage: Pick<Storage, 'getItem'>): RecentLucideIcon[] {
    try {
        const value: unknown = JSON.parse(storage.getItem(storageKey) ?? '[]');
        if (!Array.isArray(value)) return [];

        return value
            .filter(
                (item): item is RecentLucideIcon =>
                    typeof item === 'object' &&
                    item !== null &&
                    typeof item.name === 'string' &&
                    (item.color === null || typeof item.color === 'string'),
            )
            .slice(0, historyLimit);
    } catch {
        return [];
    }
}

export function rememberLucideIcon(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    icon: RecentLucideIcon,
): RecentLucideIcon[] {
    const recent = [
        icon,
        ...readRecentLucideIcons(storage).filter((item) => item.name !== icon.name || item.color !== icon.color),
    ].slice(0, historyLimit);

    try {
        storage.setItem(storageKey, JSON.stringify(recent));
    } catch {
        // The selector remains usable when browser storage is unavailable.
    }

    return recent;
}
