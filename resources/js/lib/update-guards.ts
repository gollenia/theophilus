type UpdateGuard = () => boolean | Promise<boolean>;

const guards = new Set<UpdateGuard>();

export function registerUpdateGuard(guard: UpdateGuard): () => void {
    guards.add(guard);
    return () => {
        guards.delete(guard);
    };
}

export async function canApplyUpdate(): Promise<boolean> {
    for (const guard of guards) {
        try {
            if (!(await guard())) return false;
        } catch {
            return false;
        }
    }
    return true;
}

async function checkBeforeReload() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), 15000);
    });
    try {
        return await Promise.race([canApplyUpdate(), timeout]);
    } finally {
        clearTimeout(timer);
    }
}

export async function prepareUpdate(activate: () => Promise<boolean>, online: () => boolean) {
    if (!online()) return 'offline';
    if (!(await checkBeforeReload())) return 'blocked';
    if (!(await activate())) return 'failed';
    if (!(await checkBeforeReload())) return 'blocked';
    return online() ? 'ready' : 'offline';
}
