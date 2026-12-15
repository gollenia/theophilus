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
