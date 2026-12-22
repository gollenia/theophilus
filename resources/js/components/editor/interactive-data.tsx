import { type BaseComponentProps, useBoundProp } from '@json-render/react';
import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

type Row = Record<string, string | number | boolean>;
export function InteractiveDataTable({
    props,
    bindings,
}: BaseComponentProps<{ label: string; rows: Row[]; columns: { key: string; label: string }[]; editable?: boolean }>) {
    const { t: tEditor } = useTranslation('editor');

    const [boundRows, setRows] = useBoundProp(props.rows, bindings?.rows);
    const rows = boundRows ?? props.rows;
    const id = useId();
    const keys = useMemo(() => Array.from({ length: rows.length }, (_, index) => `${id}-${index}`), [id, rows.length]);
    function updateRow(index: number, key: string, value: string | number | boolean) {
        setRows(rows.map((row, current) => (current === index ? { ...row, [key]: value } : row)));
    }
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <caption className="mb-2 text-left font-medium">{props.label}</caption>
                <thead>
                    <tr className="border-b border-neutral-300 dark:border-neutral-700">
                        {props.columns.map((column) => (
                            <th key={column.key} scope="col" className="px-2 py-1 font-medium">
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, index) => (
                        <tr key={keys[index]} className="border-b border-neutral-300 dark:border-neutral-700">
                            {props.columns.map((column) => (
                                <td key={column.key} className="px-2 py-1">
                                    {props.editable && typeof row[column.key] === 'boolean' ? (
                                        <Checkbox
                                            aria-label={tEditor('dataRow', { column: column.label, index: index + 1 })}
                                            checked={row[column.key] as boolean}
                                            onCheckedChange={(value) => updateRow(index, column.key, value)}
                                        />
                                    ) : props.editable ? (
                                        <Input
                                            aria-label={tEditor('dataRow', { column: column.label, index: index + 1 })}
                                            type={typeof row[column.key] === 'number' ? 'number' : 'text'}
                                            value={String(row[column.key] ?? '')}
                                            maxLength={200}
                                            onChange={(event) => {
                                                const previous = row[column.key];
                                                if (typeof previous === 'number') {
                                                    const next = event.target.valueAsNumber;
                                                    if (Number.isFinite(next) && Math.abs(next) <= 10000)
                                                        updateRow(index, column.key, next);
                                                } else updateRow(index, column.key, event.target.value);
                                            }}
                                        />
                                    ) : (
                                        String(row[column.key] ?? '')
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
export function InteractiveRepeat({ props }: BaseComponentProps<{ label: string; items: (string | number)[] }>) {
    if (!Array.isArray(props.items))
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {props.label}: –
            </p>
        );
    return (
        <div className="space-y-2">
            <p className="text-sm font-medium">{props.label}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
                {props.items.map((item, index) => (
                    <li key={JSON.stringify([index, item])}>{item}</li>
                ))}
            </ul>
        </div>
    );
}
