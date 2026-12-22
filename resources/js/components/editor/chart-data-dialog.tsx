import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { type Column, DataGrid, renderTextEditor } from 'react-data-grid';
import { useTranslation } from 'react-i18next';
import 'react-data-grid/lib/styles.css';
import type { ChartRow, ManualChartData } from '@/components/editor/chart-block-data';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function ChartDataDialog({
    initial,
    onSave,
    onClose,
}: {
    initial: ManualChartData;
    onSave: (data: ManualChartData) => void;
    onClose: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [data, setData] = useState(() => structuredClone(initial));
    const [error, setError] = useState('');
    const columns: Column<ChartRow>[] = [
        { key: 'name', name: tEditor('category'), width: 200, resizable: true, renderEditCell: renderTextEditor },
        ...data.columns.map(
            (column): Column<ChartRow> => ({
                key: column.id,
                name: column.label || tEditor('value'),
                width: 150,
                resizable: true,
                renderEditCell: renderTextEditor,
            }),
        ),
        {
            key: 'actions',
            name: '',
            width: 48,
            renderCell: ({ row }) => (
                <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={tEditor('removeNamedRow', { name: row.name || '' })}
                    onClick={() =>
                        setData((current) => ({ ...current, rows: current.rows.filter((item) => item.id !== row.id) }))
                    }
                >
                    <Trash2 />
                </Button>
            ),
        },
    ];
    function save() {
        const invalid = data.rows.some((row) =>
            data.columns.some(
                (column) => row[column.id]?.trim() && !Number.isFinite(Number(row[column.id].replace(',', '.'))),
            ),
        );
        if (invalid) {
            setError(tEditor('enterValidNumbersInTheValue'));
            return;
        }
        onSave({
            ...data,
            rows: data.rows.map((row) => {
                const normalized = { ...row };
                for (const column of data.columns) normalized[column.id] = (row[column.id] ?? '').replace(',', '.');
                return normalized;
            }),
        });
    }
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                <DialogHeader>
                    <DialogTitle>{tEditor('editChartData')}</DialogTitle>
                    <DialogDescription>{tEditor('chartDataHint')}</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {data.columns.map((column, index) => (
                            <div key={column.id} className="flex items-center gap-1">
                                <Input
                                    aria-label={tEditor('seriesName', { index: index + 1 })}
                                    className="w-36"
                                    value={column.label}
                                    onChange={(event) =>
                                        setData((current) => ({
                                            ...current,
                                            columns: current.columns.map((item) =>
                                                item.id === column.id ? { ...item, label: event.target.value } : item,
                                            ),
                                        }))
                                    }
                                />
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={data.columns.length <= 1}
                                    aria-label={tEditor('removeSeries', { label: column.label })}
                                    onClick={() =>
                                        setData((current) => ({
                                            ...current,
                                            columns: current.columns.filter((item) => item.id !== column.id),
                                            rows: current.rows.map((row) => {
                                                const next = { ...row };
                                                delete next[column.id];
                                                return next;
                                            }),
                                        }))
                                    }
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            disabled={data.columns.length >= 5}
                            onClick={() => {
                                const id = crypto.randomUUID();
                                setData((current) => ({
                                    ...current,
                                    columns: [
                                        ...current.columns,
                                        { id, label: tEditor('chartSeries', { number: current.columns.length + 1 }) },
                                    ],
                                    rows: current.rows.map((row) => ({ ...row, [id]: '' })),
                                }));
                            }}
                        >
                            <Plus /> {tEditor('series')}
                        </Button>
                    </div>
                    <DataGrid
                        columns={columns}
                        rows={data.rows}
                        rowKeyGetter={(row) => row.id}
                        onRowsChange={(rows) => {
                            setError('');
                            setData((current) => ({ ...current, rows }));
                        }}
                        className="w-full rounded-lg border scheme-light dark:scheme-dark"
                        style={{ height: 'min(50vh, 480px)' }}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            const id = crypto.randomUUID();
                            setData((current) => ({
                                ...current,
                                rows: [
                                    ...current.rows,
                                    {
                                        id,
                                        name: '',
                                        ...Object.fromEntries(current.columns.map((column) => [column.id, ''])),
                                    },
                                ],
                            }));
                        }}
                    >
                        <Plus /> {tEditor('row')}
                    </Button>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose}>
                        {tEditor('cancel')}
                    </Button>
                    <Button type="button" onClick={save}>
                        {tEditor('apply')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
