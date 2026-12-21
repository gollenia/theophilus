import { colorStyle } from '@/lib/color-palette';
export function SubtaskColor({ color }: { color?: string | null }) {
    if (!color) return null;
    const style = colorStyle(color);
    return (
        <span
            aria-hidden="true"
            title={style.label}
            className={`size-2 shrink-0 self-center rounded-full ${style.dot}`}
        />
    );
}
