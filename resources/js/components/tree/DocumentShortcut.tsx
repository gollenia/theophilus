import { ContextMenuShortcut } from '@/components/ui/context-menu';
import { useShortcutModifier } from '@/components/workspace/useShortcutModifier';

export function DocumentShortcut({ keys }: { keys: string }) {
    const modifier = useShortcutModifier();

    return (
        <ContextMenuShortcut title="Für das aktuell geöffnete Dokument">
            {modifier}+{keys}
        </ContextMenuShortcut>
    );
}
