import { TogglePlugin, useToggleButton, useToggleButtonState } from '@platejs/toggle/react';
import { ChevronDown } from 'lucide-react';
import { PlateElement, type PlateElementProps } from 'platejs/react';
import { useTranslation } from 'react-i18next';
import { useToggleFrames } from '@/components/editor/toggle-frame';
import { Button } from '@/components/ui/button';

function ToggleElement(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const frames = useToggleFrames(props.editor, props.element);
    const state = useToggleButtonState(String(props.element.id));
    const { buttonProps, open } = useToggleButton(state);

    return (
        <PlateElement
            {...props}
            className={`relative min-h-10 px-3 py-3 pr-10 font-medium ${frames.some((frame) => frame.first) ? '' : 'rounded-lg border border-neutral-300 dark:border-neutral-700'}`}
        >
            {props.children}
            <Button
                {...buttonProps}
                type="button"
                variant="ghost"
                size="icon-sm"
                contentEditable={false}
                aria-label={open ? tEditor('collapseContent') : tEditor('expandContent')}
                aria-expanded={open}
                className="absolute top-2 right-1 text-muted-foreground"
            >
                <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${open ? '' : '-rotate-90'}`} />
            </Button>
        </PlateElement>
    );
}

export const ToggleKit = [TogglePlugin.withComponent(ToggleElement)];
