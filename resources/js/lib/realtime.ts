import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { channelPool } from './channelPool';

const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content || '';
const key = meta('reverb-key');

export const realtime = key
    ? new Echo({
          broadcaster: 'reverb',
          client: new Pusher(key, {
              wsHost: meta('reverb-host') || window.location.hostname,
              wsPort: Number(meta('reverb-port') || 80),
              wssPort: Number(meta('reverb-port') || 443),
              forceTLS: meta('reverb-scheme') === 'https',
              enabledTransports: ['ws', 'wss'],
              channelAuthorization: {
                  transport: 'ajax',
                  endpoint: '/broadcasting/auth',
                  headers: { 'X-CSRF-TOKEN': meta('csrf-token') },
              },
              cluster: '',
          }),
      })
    : null;

export const acquireChannel = channelPool(
    (name) => realtime?.private(name),
    (name) => realtime?.leaveChannel(`private-${name}`),
);

export function socketHeaders(): Record<string, string> {
    const socketId = realtime?.socketId();
    return socketId ? { 'X-Socket-ID': socketId } : {};
}

let pendingWrites = 0;
const writeListeners = new Set<() => void>();

export function onRealtimeWrite(listener: () => void) {
    writeListeners.add(listener);
    return () => writeListeners.delete(listener);
}

export function trackRealtimeWrite(): () => void {
    pendingWrites++;
    for (const listener of writeListeners) listener();
    return () => {
        pendingWrites--;
    };
}

export function hasPendingRealtimeWrites(): boolean {
    return pendingWrites > 0;
}
