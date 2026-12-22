import { useTranslation } from 'react-i18next';
import { colorStyle } from '@/lib/color-palette';
export function SubtaskColor({ color }: { color?: string | null }) {
    const { t } = useTranslation('common');
    if (!color) return null;
    const style = colorStyle(color);
    return (
        <span
            aria-hidden="true"
            title={t(style.labelKey)}
            className={`size-2 shrink-0 self-center rounded-full ${style.dot}`}
        />
    );
}
