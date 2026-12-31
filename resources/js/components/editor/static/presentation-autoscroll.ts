export const minSpeed = 5;
export const maxSpeed = 80;
export const speedKey = 'theophilus.presentation.scrollSpeed';

export function savedSpeed() {
    try {
        const speed = Number(localStorage.getItem(speedKey));
        if (Number.isInteger(speed) && speed >= minSpeed && speed <= maxSpeed) return speed;
    } catch {
        // Storage is optional.
    }
    return 20;
}

export function startAutoscroll(view: HTMLElement, speed: number, pause: () => void) {
    // Browsers round scrollTop. Keep fractional pixels between frames.
    let position = view.scrollTop;
    let previous = performance.now();
    let frame = requestAnimationFrame(advance);

    function advance(now: number) {
        const end = view.scrollHeight - view.clientHeight;
        if (Math.abs(view.scrollTop - position) > 1) {
            pause();
            return;
        }
        const elapsed = Math.max(0, Math.min(100, now - previous));
        previous = now;
        position = Math.min(end, position + (speed * elapsed) / 1000);
        view.scrollTop = position;
        if (position >= end) pause();
        else frame = requestAnimationFrame(advance);
    }

    const stop = () => {
        cancelAnimationFrame(frame);
        pause();
    };
    const onVisibilityChange = () => {
        if (document.hidden) stop();
    };
    view.addEventListener('wheel', stop, { passive: true });
    view.addEventListener('touchmove', stop, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
        cancelAnimationFrame(frame);
        view.removeEventListener('wheel', stop);
        view.removeEventListener('touchmove', stop);
        document.removeEventListener('visibilitychange', onVisibilityChange);
    };
}
