import { type ImgHTMLAttributes, useCallback, useEffect, useRef, useState } from 'react';
import { coverFocus, coverObjectPosition } from './coverFocus';

export function CoverFocalImage({
    alt,
    focusX,
    focusY,
    src,
    style,
    onLoad,
    ...props
}: ImgHTMLAttributes<HTMLImageElement> & { alt: string; focusX?: number | null; focusY?: number | null }) {
    const imageRef = useRef<HTMLImageElement>(null);
    const point = coverFocus(focusX, focusY);
    const [position, setPosition] = useState(`${point.x}% ${point.y}%`);
    const updatePosition = useCallback(() => {
        const image = imageRef.current;
        if (!image) return;
        setPosition(
            coverObjectPosition(
                { width: image.naturalWidth, height: image.naturalHeight },
                { width: image.clientWidth, height: image.clientHeight },
                { x: point.x, y: point.y },
            ),
        );
    }, [point.x, point.y]);
    useEffect(() => {
        const image = imageRef.current;
        if (!image) return;
        updatePosition();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', updatePosition);
            return () => window.removeEventListener('resize', updatePosition);
        }
        const observer = new ResizeObserver(updatePosition);
        observer.observe(image);
        return () => observer.disconnect();
    }, [updatePosition]);
    return (
        <img
            {...props}
            alt={alt}
            ref={imageRef}
            src={src}
            style={{ ...style, objectPosition: position }}
            onLoad={(event) => {
                updatePosition();
                onLoad?.(event);
            }}
        />
    );
}
