import { useLayoutEffect, useRef } from 'react';

/** Fixed elements are relative to the layout viewport even when the keyboard shrinks the visual viewport. */
export function useKeyboardEdge<T extends HTMLElement = HTMLDivElement>(onHeightChange?: (height: number) => void) {
    const ref = useRef<T>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        const viewport = window.visualViewport;
        if (!element || !viewport) return;

        function update() {
            if (!element || !viewport) return;
            const bottom = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
            onHeightChange?.(Math.round(viewport.height));
            element.style.setProperty('--editor-bottom-offset', `${bottom}px`);
            element.style.bottom = `${bottom}px`;
            element.style.maxHeight = `${viewport.height}px`;
            element.style.setProperty('--editor-safe-bottom', bottom > 0 ? '0px' : 'env(safe-area-inset-bottom, 0px)');
        }
        update();
        viewport.addEventListener('resize', update);
        viewport.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        return () => {
            viewport.removeEventListener('resize', update);
            viewport.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, [onHeightChange]);
    return ref;
}
