import { FileUp } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type CsvDelimiter, CsvError, decodeCsv, detectCsvDelimiter, parseCsv } from '@/components/editor/csv-table';
import { replaceTableFromCsv } from '@/components/editor/import-csv-table';
import type { SelectedTable } from '@/components/editor/table-inspector';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type DelimiterOption = 'auto' | 'comma' | 'semicolon' | 'tab';
const delimiters: Record<Exclude<DelimiterOption, 'auto'>, CsvDelimiter> = { comma: ',', semicolon: ';', tab: '\t' };

export function CsvTableImport({
    table,
    canEdit,
    onChange,
}: {
    table: SelectedTable;
    canEdit: boolean;
    onChange: (table: SelectedTable | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');
    const delimiterLabels: Record<CsvDelimiter, string> = {
        ',': tEditor('comma'),
        ';': tEditor('semicolon'),
        '\t': tEditor('tab'),
    };

    const fileId = useId();
    const delimiterId = useId();
    const [source, setSource] = useState<string | null>(null);
    const [fileName, setFileName] = useState('');
    const [delimiter, setDelimiter] = useState<DelimiterOption>('auto');
    const [header, setHeader] = useState(true);
    const [error, setError] = useState('');
    const requestId = useRef(0);
    const parsed = useMemo(() => {
        if (source === null) return null;
        try {
            const selected = delimiter === 'auto' ? detectCsvDelimiter(source) : delimiters[delimiter];
            return { rows: parseCsv(source, selected), delimiter: selected, error: '' };
        } catch (exception) {
            return {
                rows: [],
                delimiter: null,
                error: tEditor(exception instanceof CsvError ? exception.key : 'csvReadFailed'),
            };
        }
    }, [source, delimiter, tEditor]);

    async function selectFile(file: File | undefined) {
        const current = ++requestId.current;
        setSource(null);
        setError('');
        setFileName('');
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            setError(tEditor('csvFileSizeLimit'));
            return;
        }
        try {
            const content = decodeCsv(await file.arrayBuffer());
            if (current !== requestId.current) return;
            setSource(content);
            setFileName(file.name);
            setDelimiter('auto');
        } catch {
            if (current === requestId.current) setError(tEditor('csvReadFailed'));
        }
    }

    function importTable() {
        if (!canEdit || !parsed || parsed.error || parsed.rows.length === 0) return;
        const updated = replaceTableFromCsv(table.editor, table.element, parsed.rows, header);
        if (!updated) {
            setError(tEditor('tableUnavailable'));
            return;
        }
        onChange({ editor: table.editor, element: updated });
        setSource(null);
        setFileName('');
        setError('');
    }

    return (
        <div className="space-y-3 pt-3">
            <Label htmlFor={fileId}>{tEditor('csvFile')}</Label>
            <Input
                id={fileId}
                type="file"
                accept=".csv,.tsv,text/csv,text/tab-separated-values"
                disabled={!canEdit}
                onChange={(event) => {
                    void selectFile(event.target.files?.[0]);
                    event.currentTarget.value = '';
                }}
            />
            {source !== null && (
                <>
                    <div className="space-y-2">
                        <Label htmlFor={delimiterId}>{tEditor('delimiter')}</Label>
                        <Select
                            items={{
                                auto: tEditor('automatic'),
                                semicolon: tEditor('semicolon'),
                                comma: tEditor('comma'),
                                tab: tEditor('tab'),
                            }}
                            value={delimiter}
                            onValueChange={(value) => {
                                if (value === 'auto' || value === 'comma' || value === 'semicolon' || value === 'tab')
                                    setDelimiter(value);
                            }}
                        >
                            <SelectTrigger id={delimiterId} className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="auto">{tEditor('automatic')}</SelectItem>
                                <SelectItem value="semicolon">{tEditor('semicolon')}</SelectItem>
                                <SelectItem value="comma">{tEditor('comma')}</SelectItem>
                                <SelectItem value="tab">{tEditor('tab')}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Label className="cursor-pointer">
                        <Checkbox checked={header} onCheckedChange={(checked) => setHeader(checked === true)} />{' '}
                        {tEditor('firstRowIsAHeader')}
                    </Label>
                </>
            )}
            {(error || parsed?.error) && (
                <p role="alert" className="text-sm text-destructive">
                    {error || parsed?.error}
                </p>
            )}
            {parsed && !parsed.error && parsed.rows.length > 0 && (
                <>
                    <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                            {fileName} · {tEditor('rows', { count: parsed.rows.length })} ·{' '}
                            {tEditor('columns', { count: parsed.rows[0].length })} ·{' '}
                            {parsed.delimiter ? delimiterLabels[parsed.delimiter] : ''}
                        </p>
                        <div className="max-h-48 overflow-auto rounded-md border border-neutral-300 dark:border-neutral-700">
                            <table className="w-full border-collapse text-left text-xs">
                                <tbody>
                                    {parsed.rows.slice(0, 5).map((row, rowIndex) => (
                                        <tr
                                            // biome-ignore lint/suspicious/noArrayIndexKey: Preview rows are positional and have no state.
                                            key={rowIndex}
                                            className={header && rowIndex === 0 ? 'bg-muted font-medium' : ''}
                                        >
                                            {row.slice(0, 6).map((value, colIndex) => (
                                                <td
                                                    // biome-ignore lint/suspicious/noArrayIndexKey: Preview cells are positional and have no state.
                                                    key={colIndex}
                                                    className="max-w-40 truncate border-b border-r border-neutral-300 px-2 py-1 last:border-r-0 dark:border-neutral-700"
                                                >
                                                    {value || '\u00a0'}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {(parsed.rows.length > 5 || parsed.rows[0].length > 6) && (
                            <p className="text-xs text-muted-foreground">{tEditor('previewOfUpTo5Rows')}</p>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground">{tEditor('existingTableContentsWillBeReplaced')}</p>
                    <Button type="button" size="sm" disabled={!canEdit} onClick={importTable}>
                        <FileUp /> {tEditor('replaceTable')}
                    </Button>
                </>
            )}
        </div>
    );
}
