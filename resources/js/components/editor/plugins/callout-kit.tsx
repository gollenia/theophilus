import { CalloutPlugin } from '@platejs/callout/react';
import { icons } from 'lucide-react';
import type { TCalloutElement, TElement } from 'platejs';
import { PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { resolveCalloutColor } from '@/components/editor/callout-colors';
import { Button } from '@/components/ui/button';

const IconSelectorDialog = lazy(() =>
    import('@/components/iconSelector/IconSelectorDialog').then((module) => ({ default: module.IconSelectorDialog })),
);

function CalloutElement(props: PlateElementProps<TCalloutElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const [open, setOpen] = useState(false);
    const color = resolveCalloutColor(props.element.backgroundColor);
    const icon = typeof props.element.icon === 'string' && props.element.icon ? props.element.icon : '💡';
    const Icon =
        props.element.iconType === 'lucide' && Object.hasOwn(icons, icon) ? icons[icon as keyof typeof icons] : null;
    const iconContent = Icon ? (
        <Icon aria-hidden="true" className="size-5" />
    ) : (
        <span aria-hidden="true">{props.element.iconType === 'lucide' ? '💡' : icon}</span>
    );

    function selectIcon(iconType: 'emoji' | 'lucide', value: string) {
        const path =
            props.editor.api.findPath(props.element) ??
            (typeof props.element.id === 'string'
                ? props.editor.api.node<TElement>({ at: [], match: { id: props.element.id } })?.[1]
                : undefined);
        if (path) props.editor.tf.setNodes({ icon: value, iconType }, { at: path });
        setOpen(false);
    }

    return (
        <PlateElement
            {...props}
            className={`my-3 flex gap-3 rounded-lg p-4 ${color?.className ?? 'bg-muted'}`}
            style={{
                backgroundColor:
                    !color && typeof props.element.backgroundColor === 'string'
                        ? props.element.backgroundColor
                        : undefined,
            }}
        >
            <div contentEditable={false} className="shrink-0">
                {readOnly ? (
                    iconContent
                ) : (
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={tEditor('changeCalloutIcon')}
                        className="-m-1 text-lg"
                        onClick={() => setOpen(true)}
                    >
                        {iconContent}
                    </Button>
                )}
                {!readOnly && open && (
                    <Suspense fallback={null}>
                        <IconSelectorDialog
                            open={open}
                            onOpenChange={setOpen}
                            onSelectIcon={selectIcon}
                            title={tEditor('calloutIcon')}
                            description={tEditor('chooseAnEmojiOrALucide')}
                        />
                    </Suspense>
                )}
            </div>
            <div className="min-w-0 flex-1">{props.children}</div>
        </PlateElement>
    );
}

export const CalloutKit = [CalloutPlugin.withComponent(CalloutElement)];
