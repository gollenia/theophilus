export type SettingsFrameMessage =
    | 'theophilus:settings-user-updated'
    | 'theophilus:settings-calendar-updated'
    | 'theophilus:settings-close';

export function readSettingsFrameMessage(
    event: { origin: string; source: unknown; data: unknown },
    origin: string,
    frame: unknown,
): SettingsFrameMessage | null {
    if (!frame || event.origin !== origin || event.source !== frame || typeof event.data !== 'object' || !event.data)
        return null;
    const type = (event.data as { type?: unknown }).type;
    return type === 'theophilus:settings-user-updated' ||
        type === 'theophilus:settings-calendar-updated' ||
        type === 'theophilus:settings-close'
        ? type
        : null;
}
