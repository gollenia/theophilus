import { TogglePlugin, useToggleButton, useToggleButtonState } from '@platejs/toggle/react';
import { ChevronRight } from 'lucide-react';
import { PlateElement, type PlateElementProps } from 'platejs/react';

function ToggleElement(props: PlateElementProps) {
    const state = useToggleButtonState(String(props.element.id));
    const { buttonProps, open } = useToggleButton(state);

    return (
        <PlateElement {...props} className="relative rounded-md py-1 pl-6 hover:bg-accent cursor-pointer">
            <button
                {...buttonProps}
                type="button"
                contentEditable={false}
                aria-label={open ? 'Inhalt zuklappen' : 'Inhalt aufklappen'}
                aria-expanded={open}
                className="absolute top-1 left-0 flex size-6 items-center justify-center rounded text-muted-foreground cursor-pointer"
            >
                <ChevronRight className={`size-5 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
            {/* The editable title remains text; the adjacent button provides keyboard access. */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: The toggle button supplies the accessible control. */}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard activation is provided by the toggle button. */}
            <span
                onClick={(event) => {
                    if (event.detail !== 1 || (event.target as HTMLElement).closest('button, a, input, textarea'))
                        return;
                    if (!window.getSelection()?.isCollapsed) return;
                    if (typeof props.element.id === 'string') {
                        props.editor.getApi(TogglePlugin).toggle.toggleIds([props.element.id]);
                    }
                }}
            >
                {props.children}
            </span>
        </PlateElement>
    );
}

export const ToggleKit = [TogglePlugin.withComponent(ToggleElement)];
