export function SpacerWidget({ editing }: { editing: boolean }) {
    return (
        <div
            className={`h-full min-w-0 flex-1 ${editing ? 'flex items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground' : ''}`}
        >
            {editing && 'Abstandshalter'}
        </div>
    );
}
