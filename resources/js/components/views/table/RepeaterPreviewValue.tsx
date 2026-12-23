export type PreviewValue = { value: string; count?: string };

export function RepeaterPreviewValue({ preview }: { preview: PreviewValue }) {
    return (
        <span className="block min-w-0 truncate">
            {preview.value}
            {preview.count && <span className="text-xs text-muted-foreground"> · {preview.count}</span>}
        </span>
    );
}
