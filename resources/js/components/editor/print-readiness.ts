export type PrintReadiness = 'loading' | 'ready' | 'error';

export function getPrintReadiness(root: HTMLElement, fontsReady: boolean): PrintReadiness {
    const images = Array.from(root.querySelectorAll('img'));
    if (root.querySelector('[role="alert"]') || images.some((image) => image.complete && image.naturalWidth === 0)) {
        return 'error';
    }
    if (!fontsReady || root.querySelector('[data-print-loading]') || images.some((image) => !image.complete)) {
        return 'loading';
    }
    return 'ready';
}
