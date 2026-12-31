// Echo shares private channels by name. Each caller removes its own listeners before releasing.
export function channelPool<T>(open: (name: string) => T, leave: (name: string) => void) {
    const channels = new Map<string, { channel: T; users: number }>();
    return (name: string) => {
        const entry = channels.get(name) ?? { channel: open(name), users: 0 };
        entry.users++;
        channels.set(name, entry);
        let released = false;
        return {
            channel: entry.channel,
            release() {
                if (released) return;
                released = true;
                if (--entry.users === 0) {
                    channels.delete(name);
                    leave(name);
                }
            },
        };
    };
}
