import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import { ColorPicker } from '@/components/ui/color-picker';
import { Textarea } from '@/components/ui/textarea';
import type { Widget } from '../../dashboardTypes';
export function TextWidget({
    widget,
    editing,
    change,
}: {
    widget: Widget;
    editing: boolean;
    change: (id: string, updates: Partial<Widget>) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    return (
        <>
            {editing && widget.type === 'text' && (
                <div className="mb-2 space-y-1 text-xs">
                    <span>{tDash('color')}</span>
                    <ColorPicker
                        label={tDash('widgetColor')}
                        value={widget.color ?? null}
                        onChange={(value) =>
                            change(widget.id, { color: (value ?? 'default') as NonNullable<Widget['color']> })
                        }
                    />
                </div>
            )}
            {editing ? (
                <Textarea
                    aria-label={tDash('widgetText')}
                    value={widget.text ?? ''}
                    maxLength={5000}
                    onChange={(event) => change(widget.id, { text: event.target.value })}
                />
            ) : (
                <p className="whitespace-pre-wrap">{widget.text}</p>
            )}
        </>
    );
}

export const textWidgetHeader = {
    get defaultTitle() {
        return i18n.t('dashboard:text');
    },
};
