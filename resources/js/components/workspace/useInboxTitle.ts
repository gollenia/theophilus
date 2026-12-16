import { useEffect } from 'react';
import { createInboxTitleIndicator } from './inboxTitleIndicator';

export function useInboxTitle(unreadCount: number) {
    useEffect(() => {
        const indicator = createInboxTitleIndicator(document.title);
        function update() {
            const nextTitle = indicator.update(document.title, document.hidden, unreadCount);
            if (document.title !== nextTitle) document.title = nextTitle;
        }
        const observer = new MutationObserver(update);
        observer.observe(document.head, { childList: true, subtree: true, characterData: true });
        document.addEventListener('visibilitychange', update);
        update();
        return () => {
            observer.disconnect();
            document.removeEventListener('visibilitychange', update);
            const title = indicator.restore(document.title);
            if (document.title !== title) document.title = title;
        };
    }, [unreadCount]);
}
