export function createInboxSoundTracker() {
    let userId: number | null = null;
    let latestId = 0;

    return (nextUserId: number, nextId: number): boolean => {
        if (userId !== nextUserId) {
            userId = nextUserId;
            latestId = nextId;
            return false;
        }
        if (nextId <= latestId) return false;
        latestId = nextId;
        return true;
    };
}
