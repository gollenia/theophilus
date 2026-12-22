import { ResizeHandle } from '@platejs/resizable';
import { getTableColumnCount } from '@platejs/table';
import {
    TableCellHeaderPlugin,
    TableCellPlugin,
    TablePlugin,
    TableProvider,
    TableRowPlugin,
    useCellIndices,
    useTableCellElement,
    useTableCellElementResizable,
    useTableColSizes,
    useTableMergeState,
    useTableSelectionDom,
} from '@platejs/table/react';
import {
    Columns2PlusRight,
    Columns3,
    Combine,
    Grid2X2,
    Minus,
    Rows2PlusBottom,
    Rows3,
    SplitSquareHorizontal,
    Trash2,
} from 'lucide-react';
import type { TTableCellElement, TTableElement } from 'platejs';
import {
    PlateElement,
    type PlateElementProps,
    useEditorSelector,
    useReadOnly,
    useSelected,
    withHOC,
} from 'platejs/react';
import { createContext, Fragment, useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BorderChoice, setCellBorders } from '@/components/editor/table-borders';
import { tableHighlightsHeader } from '@/components/editor/table-style';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const TableBorderContext = createContext<{ mode: 'all' | 'outer' | 'none'; rows: number; columns: number }>({
    mode: 'all',
    rows: 0,
    columns: 0,
});

const Table = withHOC(TableProvider, function Table(props: PlateElementProps<TTableElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const selected = useSelected();
    const textSelectedInCell = useEditorSelector(
        (editor) => editor.api.isExpanded() && (editor.getApi(TablePlugin).table.getSelectedCellIds()?.length ?? 0) < 2,
        [],
    );
    const sizes = useTableColSizes();
    const tableRef = useRef<HTMLTableElement>(null);
    const [borderMenuOpen, setBorderMenuOpen] = useState(false);
    const selectedCells = useRef<TTableCellElement[]>([]);
    useTableSelectionDom(tableRef);
    const { canMerge, canSplit } = useTableMergeState();
    const columnCount = getTableColumnCount(props.element);
    const columns = Array.from({ length: columnCount }, (_, index) => sizes[index] || 120);
    const transforms = props.editor.getTransforms(TablePlugin);
    const borders =
        props.element.tableBorders === 'outer' || props.element.tableBorders === 'none'
            ? props.element.tableBorders
            : 'all';
    return (
        <PlateElement {...props} className="relative my-3">
            {!readOnly && ((selected && !textSelectedInCell) || borderMenuOpen) && (
                <div
                    contentEditable={false}
                    role="toolbar"
                    aria-label={tEditor('tableActions')}
                    className="absolute top-0 left-0 z-30 flex max-w-full -translate-y-full gap-1 overflow-x-auto rounded-md border bg-background p-1 shadow-sm"
                    onMouseDown={(event) => event.preventDefault()}
                >
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => transforms.insert.tableRow({ select: true })}
                        aria-label={tEditor('addRowBelow')}
                        title={tEditor('addRowBelow')}
                    >
                        <Rows2PlusBottom aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => transforms.remove.tableRow()}
                        aria-label={tEditor('removeRow')}
                        title={tEditor('removeRow')}
                    >
                        <Rows3 />
                        <Minus />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => transforms.insert.tableColumn({ select: true })}
                        aria-label={tEditor('addColumnToTheRight')}
                        title={tEditor('addColumnToTheRight')}
                    >
                        <Columns2PlusRight aria-hidden="true" />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => transforms.remove.tableColumn()}
                        aria-label={tEditor('removeColumn')}
                        title={tEditor('removeColumn')}
                    >
                        <Columns3 />
                        <Minus />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={!canMerge}
                        onClick={() => transforms.table.merge()}
                        aria-label={tEditor('mergeCells')}
                        title={tEditor('mergeCells')}
                    >
                        <Combine />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={!canSplit}
                        onClick={() => transforms.table.split()}
                        aria-label={tEditor('splitCell')}
                        title={tEditor('splitCell')}
                    >
                        <SplitSquareHorizontal />
                    </Button>
                    <DropdownMenu
                        open={borderMenuOpen}
                        onOpenChange={(open) => {
                            if (open) {
                                const cells = props.editor.getApi(TablePlugin).table.getSelectedCells();
                                const current = props.editor.api.block<TTableCellElement>({
                                    match: { type: ['td', 'th'] },
                                });
                                selectedCells.current = cells?.length
                                    ? (cells as TTableCellElement[])
                                    : current
                                      ? [current[0]]
                                      : [];
                            }
                            setBorderMenuOpen(open);
                        }}
                    >
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label={tEditor('cellBorders')}
                                    title={tEditor('cellBorders')}
                                >
                                    <Grid2X2 />
                                </Button>
                            }
                        />
                        <DropdownMenuContent align="start" className="w-52">
                            {([1, 0] as const).map((size) => (
                                <Fragment key={size}>
                                    {size === 0 && <DropdownMenuSeparator />}
                                    <DropdownMenuGroup>
                                        <DropdownMenuLabel>
                                            {size ? tEditor('addBorder') : tEditor('removeBorder')}
                                        </DropdownMenuLabel>
                                        {(
                                            [
                                                { value: 'top', label: tEditor('top') },
                                                { value: 'bottom', label: tEditor('bottom') },
                                                { value: 'left', label: tEditor('left') },
                                                { value: 'right', label: tEditor('right') },
                                                { value: 'outer', label: tEditor('outside') },
                                                { value: 'all', label: tEditor('allEdges') },
                                            ] as { value: BorderChoice; label: string }[]
                                        ).map(({ value, label }) => (
                                            <DropdownMenuItem
                                                key={value}
                                                onClick={() =>
                                                    setCellBorders(props.editor, selectedCells.current, value, size)
                                                }
                                            >
                                                {label}
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                </Fragment>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => transforms.remove.table()}
                        aria-label={tEditor('removeTable')}
                        title={tEditor('removeTable')}
                    >
                        <Trash2 />
                    </Button>
                </div>
            )}
            <div className="overflow-x-auto">
                <TableBorderContext.Provider
                    value={{ mode: borders, rows: props.element.children.length, columns: columnCount }}
                >
                    <table
                        ref={tableRef}
                        className={`table-fixed border-collapse ${props.element.stripedRows === true ? '[&_tr:nth-child(even)]:bg-muted/40' : ''} ${tableHighlightsHeader(props.element) ? '[&_tr:first-child]:bg-muted' : ''}`}
                        style={{ width: columns.reduce((sum, size) => sum + size, 0) }}
                    >
                        <colgroup>
                            {columns.map((size, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: Columns represent positions and contain no component state; widths are indexed by position.
                                <col key={index} style={{ width: size }} />
                            ))}
                        </colgroup>
                        <tbody>{props.children}</tbody>
                    </table>
                </TableBorderContext.Provider>
            </div>
        </PlateElement>
    );
});
function TableRow(props: PlateElementProps) {
    return <PlateElement {...props} as="tr" />;
}
function TableCell(props: PlateElementProps<TTableCellElement> & { isHeader?: boolean }) {
    const { t: tEditor } = useTranslation('editor');

    const { isHeader = false, ...elementProps } = props;
    const readOnly = useReadOnly();
    const state = useTableCellElement();
    const { row, col } = useCellIndices();
    const { mode, rows, columns } = useContext(TableBorderContext);
    const cell = props.element;
    const borderSize = (side: 'top' | 'bottom' | 'left' | 'right', outer: boolean) =>
        cell.borders?.[side]?.size ?? (mode === 'all' || (mode === 'outer' && outer) ? 1 : 0);
    const { rightProps } = useTableCellElementResizable(state);
    return (
        <PlateElement
            {...elementProps}
            as={isHeader ? 'th' : 'td'}
            attributes={{
                ...props.attributes,
                'data-table-cell-id': props.element.id,
                colSpan: props.editor.getApi(TablePlugin).table.getColSpan(props.element),
                rowSpan: props.editor.getApi(TablePlugin).table.getRowSpan(props.element),
            }}
            style={{
                borderStyle: 'solid',
                borderColor: 'var(--border)',
                borderTopWidth: row === 0 ? borderSize('top', true) : 0,
                borderLeftWidth: col === 0 ? borderSize('left', true) : 0,
                borderRightWidth: borderSize('right', col + (cell.colSpan ?? 1) >= columns),
                borderBottomWidth: borderSize('bottom', row + (cell.rowSpan ?? 1) >= rows),
            }}
            className="relative p-2 text-left align-top data-[table-cell-selected=true]:bg-primary/10"
        >
            {props.children}
            {!readOnly && (
                <ResizeHandle
                    {...rightProps}
                    className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none hover:bg-sky-500/30"
                    aria-label={tEditor('resizeColumn')}
                    contentEditable={false}
                />
            )}
        </PlateElement>
    );
}
function TableHeader(props: PlateElementProps<TTableCellElement>) {
    return <TableCell {...props} isHeader />;
}
export const ContentBlocksKit = [
    TablePlugin.configure({ options: { initialTableWidth: 600, minColumnWidth: 48 }, node: { component: Table } }),
    TableRowPlugin.withComponent(TableRow),
    TableCellPlugin.withComponent(TableCell),
    TableCellHeaderPlugin.withComponent(TableHeader),
];
