import {
    BaseTableCellHeaderPlugin,
    BaseTableCellPlugin,
    BaseTablePlugin,
    BaseTableRowPlugin,
    getColSpan,
    getRowSpan,
    getTableColumnCount,
} from '@platejs/table';
import type { TTableCellElement, TTableElement, TTableRowElement } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { createContext, useContext } from 'react';
import { tableHighlightsHeader } from '@/components/editor/table-style';

const TableContext = createContext<{
    mode: 'all' | 'outer' | 'none';
    rows: number;
    columns: number;
    indices: Map<TTableCellElement, { row: number; col: number }>;
}>({
    mode: 'all',
    rows: 0,
    columns: 0,
    indices: new Map(),
});

function TableStatic(props: SlateElementProps<TTableElement>) {
    const table = props.element;
    const columns = getTableColumnCount(table);
    const sizes = Array.isArray(table.colSizes) ? table.colSizes : [];
    const widths = Array.from({ length: columns }, (_, index) => Number(sizes[index]) || 120);
    const mode = table.tableBorders === 'outer' || table.tableBorders === 'none' ? table.tableBorders : 'all';
    const indices = new Map<TTableCellElement, { row: number; col: number }>();
    const occupied: boolean[][] = [];
    table.children.forEach((row, rowIndex) => {
        let col = 0;
        (row as TTableRowElement).children.forEach((node) => {
            if (!('children' in node)) return;
            const cell = node as TTableCellElement;
            while (occupied[rowIndex]?.[col]) col++;
            indices.set(cell, { row: rowIndex, col });
            const colSpan = getColSpan(cell);
            const rowSpan = getRowSpan(cell);
            for (let r = rowIndex; r < rowIndex + rowSpan; r++) {
                occupied[r] ??= [];
                for (let c = col; c < col + colSpan; c++) occupied[r][c] = true;
            }
            col += colSpan;
        });
    });
    return (
        <SlateElement {...props} className="relative my-3">
            <div className="overflow-x-auto">
                <TableContext.Provider value={{ mode, rows: table.children.length, columns, indices }}>
                    <table
                        className={`table-fixed border-collapse ${table.stripedRows === true ? '[&_tr:nth-child(even)]:bg-muted/40' : ''} ${tableHighlightsHeader(table) ? '[&_tr:first-child]:bg-muted' : ''}`}
                        style={{ width: widths.reduce((sum, size) => sum + size, 0) }}
                    >
                        <colgroup>
                            {widths.map((width, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: Columns are positional and have no state.
                                <col key={index} style={{ width }} />
                            ))}
                        </colgroup>
                        <tbody>{props.children}</tbody>
                    </table>
                </TableContext.Provider>
            </div>
        </SlateElement>
    );
}

function TableRowStatic(props: SlateElementProps) {
    return (
        <SlateElement {...props} as="tr">
            {props.children}
        </SlateElement>
    );
}

function TableCellStatic(props: SlateElementProps<TTableCellElement> & { header?: boolean }) {
    const { header, ...elementProps } = props;
    const { mode, rows, columns, indices } = useContext(TableContext);
    const cell = props.element;
    const { row, col } = indices.get(cell) ?? { row: 0, col: 0 };
    const borderSize = (side: 'top' | 'bottom' | 'left' | 'right', outer: boolean) =>
        cell.borders?.[side]?.size ?? (mode === 'all' || (mode === 'outer' && outer) ? 1 : 0);
    return (
        <SlateElement
            {...elementProps}
            as={header ? 'th' : 'td'}
            attributes={{ ...props.attributes, colSpan: getColSpan(cell), rowSpan: getRowSpan(cell) }}
            style={{
                borderStyle: 'solid',
                borderColor: 'var(--border)',
                borderTopWidth: row === 0 ? borderSize('top', true) : 0,
                borderLeftWidth: col === 0 ? borderSize('left', true) : 0,
                borderRightWidth: borderSize('right', col + getColSpan(cell) >= columns),
                borderBottomWidth: borderSize('bottom', row + getRowSpan(cell) >= rows),
            }}
            className="relative p-2 text-left align-top"
        >
            {props.children}
        </SlateElement>
    );
}

function TableHeaderStatic(props: SlateElementProps<TTableCellElement>) {
    return <TableCellStatic {...props} header />;
}

export const BaseTableKit = [
    BaseTablePlugin.withComponent(TableStatic),
    BaseTableRowPlugin.withComponent(TableRowStatic),
    BaseTableCellPlugin.withComponent(TableCellStatic),
    BaseTableCellHeaderPlugin.withComponent(TableHeaderStatic),
];
