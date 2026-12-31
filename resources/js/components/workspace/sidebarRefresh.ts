export function sidebarDelay(connected: boolean) {
    return connected ? 300_000 : 30_000;
}

// Coalesce bursts, but don't lose changes that arrive during an outstanding request.
export function sidebarScheduler(refresh: () => Promise<void>, visible: () => boolean, connected: () => boolean) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let pending = false;
    let stopped = false;

    function schedule(immediate = false) {
        clearTimeout(timer);
        pending ||= immediate;
        if (stopped || running || !visible()) return;
        timer = setTimeout(
            async () => {
                if (stopped || !visible()) return;
                running = true;
                pending = false;
                try {
                    await refresh();
                } finally {
                    running = false;
                    schedule();
                }
            },
            pending ? 120 : sidebarDelay(connected()),
        );
    }
    return {
        schedule,
        stop() {
            stopped = true;
            clearTimeout(timer);
        },
    };
}

type Grant = { id: number; role?: string | null; permission?: string; show_properties?: boolean };
export function sidebarAccessChanged(previous: Record<string, unknown>, next: Record<string, unknown>) {
    return ['workspaces', 'sharedArticles'].some((key) => {
        const current = new Map(((next[key] ?? []) as Grant[]).map((item) => [item.id, item]));
        return ((previous[key] ?? []) as Grant[]).some((item) => {
            const updated = current.get(item.id);
            return (
                !updated ||
                (item.role !== undefined && updated.role !== item.role) ||
                updated.permission !== item.permission ||
                updated.show_properties !== item.show_properties
            );
        });
    });
}
