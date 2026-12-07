import { ColorPicker } from '@/components/ui/color-picker';

interface WorkspaceColorPickerProps {
    value: string | null;
    onChange: (color: string | null) => void;
    error?: string;
}

export function WorkspaceColorPicker({ value, onChange, error }: WorkspaceColorPickerProps) {
    return (
        <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Farbe</legend>
            <ColorPicker inline label="Workspace-Farbe" value={value} onChange={onChange} />
            {error && <p className="text-sm text-destructive">{error}</p>}
        </fieldset>
    );
}
