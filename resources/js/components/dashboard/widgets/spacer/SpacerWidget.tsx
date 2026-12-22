import { useTranslation } from 'react-i18next';
export function SpacerWidget({ editing }: { editing: boolean }) {
    const { t: tDash } = useTranslation('dashboard');

    return (
        <div
            className={`h-full min-w-0 flex-1 ${editing ? 'flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground' : ''}`}
        >
            {editing && tDash('spacer')}
        </div>
    );
}
