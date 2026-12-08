export type CoverFocus = { x: number; y: number };

export function coverFocus(x?: number | null, y?: number | null): CoverFocus {
    return {
        x: Math.max(0, Math.min(100, typeof x === 'number' && Number.isFinite(x) ? x : 50)),
        y: Math.max(0, Math.min(100, typeof y === 'number' && Number.isFinite(y) ? y : 50)),
    };
}

export function focusFromPoint(
    clientX: number,
    clientY: number,
    bounds: { left: number; top: number; width: number; height: number },
): CoverFocus | null {
    if (bounds.width <= 0 || bounds.height <= 0) return null;
    const focus = coverFocus(
        ((clientX - bounds.left) / bounds.width) * 100,
        ((clientY - bounds.top) / bounds.height) * 100,
    );
    return { x: Math.round(focus.x), y: Math.round(focus.y) };
}

export function coverObjectPosition(
    image: { width: number; height: number },
    box: { width: number; height: number },
    focus: CoverFocus,
): string {
    if (image.width <= 0 || image.height <= 0 || box.width <= 0 || box.height <= 0) return `${focus.x}% ${focus.y}%`;
    const scale = Math.max(box.width / image.width, box.height / image.height);
    const position = (rendered: number, size: number, point: number) => {
        const crop = rendered - size;
        return crop < 0.01 ? 50 : Math.max(0, Math.min(100, (((rendered * point) / 100 - size / 2) / crop) * 100));
    };
    return `${position(image.width * scale, box.width, focus.x)}% ${position(image.height * scale, box.height, focus.y)}%`;
}
