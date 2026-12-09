import { router } from '@inertiajs/react';
import { useContext, useRef } from 'react';
import { navigateAfterDocumentSave } from './document-navigation';
import { DocumentNavigationContext } from './document-navigation-context';

export function useArticleLinkNavigation() {
    const flushPending = useContext(DocumentNavigationContext);
    const navigating = useRef(false);

    return async (href: string, block?: string) => {
        if (navigating.current) return;
        navigating.current = true;
        try {
            await navigateAfterDocumentSave(flushPending, () => {
                const url = new URL(href, window.location.origin);
                if (block && url.pathname === window.location.pathname && url.search === window.location.search) {
                    if (window.location.hash !== url.hash) window.location.hash = url.hash;
                    else document.getElementById(`block-${block}`)?.scrollIntoView({ block: 'center' });
                    return;
                }
                router.visit(`${url.pathname}${url.search}${url.hash}`);
            });
        } finally {
            navigating.current = false;
        }
    };
}
