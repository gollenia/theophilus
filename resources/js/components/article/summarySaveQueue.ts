export function createSummarySaveQueue({
    initial,
    save,
    onSaved,
    onError,
    onSaving,
}: {
    initial: string;
    save: (value: string) => Promise<string>;
    onSaved: (value: string, submitted: string) => void;
    onError: () => void;
    onSaving: (saving: boolean) => void;
}) {
    let saved = initial.trim();
    let pending: string | null = null;
    let running = false;

    async function submit(value: string): Promise<void> {
        pending = value;
        if (running) return;
        running = true;
        try {
            while (pending !== null) {
                const submitted = pending;
                pending = null;
                if (submitted.trim() === saved) continue;
                onSaving(true);
                try {
                    saved = (await save(submitted.trim())).trim();
                    onSaved(saved, submitted);
                } catch {
                    if (pending === null) onError();
                }
            }
        } finally {
            running = false;
            onSaving(false);
        }
    }

    return { submit };
}
