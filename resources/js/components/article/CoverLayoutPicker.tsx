type Layout = 'standard' | 'cover';

export function CoverLayoutPicker({
    title,
    labels,
    selected,
    disabled,
    onChange,
}: {
    title: string;
    labels: Record<Layout, string>;
    selected: Layout;
    disabled: boolean;
    onChange: (value: Layout) => void;
}) {
    return (
        <fieldset disabled={disabled}>
            <legend className="text-sm font-medium">{title}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
                {(['standard', 'cover'] as const).map((value) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={selected === value}
                        onClick={() => onChange(value)}
                        className={`grid gap-2 rounded-lg border p-2 text-left text-xs transition-colors disabled:opacity-50 ${selected === value ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                    >
                        <span aria-hidden="true" className="overflow-hidden rounded border bg-background p-1.5">
                            <span
                                className={
                                    value === 'cover'
                                        ? 'flex h-12 items-end rounded-sm bg-muted-foreground/30 p-1'
                                        : 'flex h-12 flex-col gap-1'
                                }
                            >
                                {value === 'standard' && <span className="h-5 rounded-sm bg-muted-foreground/30" />}
                                <span
                                    className={
                                        value === 'cover'
                                            ? 'h-1.5 w-2/3 rounded bg-foreground/70'
                                            : 'h-1.5 w-2/3 rounded bg-foreground/50'
                                    }
                                />
                            </span>
                            <span className="mt-1 block h-1 w-full rounded bg-muted-foreground/25" />
                            <span className="mt-1 block h-1 w-4/5 rounded bg-muted-foreground/25" />
                        </span>
                        <span>{labels[value]}</span>
                    </button>
                ))}
            </div>
        </fieldset>
    );
}
