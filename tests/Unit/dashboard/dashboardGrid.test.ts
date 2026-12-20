import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyPositionConstraints, applySizeConstraints, calcGridColWidth, calcGridItemWHPx } from 'react-grid-layout/core';
import { dashboardPresentation, dashboardColumns, dashboardDragConstraints, dashboardGridGap, dashboardGridPositionStrategy, dashboardGridWidth, dashboardHorizontalPosition, normalizeDashboardLayout } from '../../../resources/js/components/dashboard/dashboardGridLayout.ts';

test('the drag position uses a coarser step while keeping the original widget size', () => {
    const position = { left: 17, top: 31, width: 137, height: 75 };
    const snapped = dashboardGridPositionStrategy(600).calcStyle(position);
    assert.match(String(snapped.transform), /--dashboard-snap-step/);
    assert.match(String(snapped.width), /--dashboard-resize-width-step/);
    assert.match(String(snapped.height), /--dashboard-resize-height-step/);
    const item = { i: 'widget', x: 1, y: 1, w: 3, h: 2 };
    const context = { cols: 10, maxRows: 100, containerWidth: 132, containerHeight: 0, rowHeight: 0, margin: [12, 12] as const, layout: [item] };
    assert.deepEqual(applyPositionConstraints(dashboardDragConstraints, item, 3, 5, context), { x: 4, y: 6 });
    assert.deepEqual(applyPositionConstraints(dashboardDragConstraints, item, 8, 99, context), { x: 6, y: 98 });
    assert.deepEqual(applySizeConstraints(dashboardDragConstraints, item, 5, 5, 'se', context), { w: 6, h: 6 });
    assert.deepEqual(applySizeConstraints(dashboardDragConstraints, item, 3, 5, 's', context), { w: 3, h: 6 });
    assert.deepEqual(applySizeConstraints(dashboardDragConstraints, item, 9, 99, 'se', context), { w: 8, h: 98 });
});

test('one grid step matches the gap and stacked widgets align with a larger widget', () => {
    const height = (units: number) => calcGridItemWHPx(units, 0, dashboardGridGap);
    assert.equal(height(5) - height(4), dashboardGridGap);
    assert.equal(height(4) + dashboardGridGap + height(6), height(10));
});

test('horizontal and vertical steps match at different available widths', () => {
    for (const width of [640, 997, 1280, 1920]) {
        const cols = dashboardColumns(width);
        const colWidth = calcGridColWidth({ containerWidth: dashboardGridWidth(cols), cols, margin: [12, 12], containerPadding: [12, 12], rowHeight: 0, maxRows: Infinity });
        assert.equal(colWidth + dashboardGridGap, dashboardGridGap);
        assert.ok(dashboardGridWidth(cols) <= width);
    }
});

test('displays legacy layouts proportionally and keeps fine positions when space allows', () => {
    assert.deepEqual(dashboardHorizontalPosition({ x: 3, w: 6, grid_version: 2 }, 100), { x: 25, w: 50 });
    assert.deepEqual(dashboardHorizontalPosition({ x: 25, w: 50, grid_version: 3 }, 110), { x: 25, w: 50 });
    assert.deepEqual(dashboardHorizontalPosition({ x: 25, w: 50, grid_version: 3 }, 40), { x: 0, w: 40 });
    assert.deepEqual(normalizeDashboardLayout([{ y: 7, h: 9, grid_version: 3 }]), [{ y: 7, h: 9, grid_version: 3 }]);
});

test('converts old positions and heights once while preserving their approximate pixels', () => {
    const [widget] = normalizeDashboardLayout([{ y: 3, h: 5 }]);
    assert.equal(widget.grid_version, 2);
    assert.ok(Math.abs(widget.y * dashboardGridGap - 3 * 62) <= 6);
    assert.ok(Math.abs((widget.h - 1) * dashboardGridGap - (5 * 50 + 4 * 12)) <= 6);
    assert.deepEqual(normalizeDashboardLayout([widget]), [widget]);
});

test('opening and closing a sidebar preserves the original coordinates and visual reading order', () => {
    const widgets = [
        { type: 'text', grid_version: 3, x: 0, y: 30, w: 60 },
        { type: 'countdown', grid_version: 3, x: 72, y: 0, w: 28 },
        { type: 'chart', grid_version: 3, x: 0, y: 0, w: 40 },
    ];
    const saved = structuredClone(widgets);
    const exact = dashboardGridWidth(100);
    assert.equal(dashboardPresentation(widgets, exact).compact, false);
    const compact = dashboardPresentation(widgets, exact - 1);
    assert.equal(compact.compact, true);
    assert.deepEqual(compact.items.map(({ index, full }) => [index, full]), [[2, true], [1, false], [0, true]]);
    assert.equal(dashboardPresentation(widgets, exact).compact, false);
    assert.deepEqual(widgets, saved);
});

test('small layouts stay free while proportional tables get enough room', () => {
    const small = { type: 'text', grid_version: 3, x: 0, y: 0, w: 24 };
    assert.equal(dashboardPresentation([small], 640).compact, false);
    assert.equal(dashboardPresentation([small], 639).compact, true);
    const table = { ...small, type: 'collection_table', grid_version: 2, w: 6 };
    assert.equal(dashboardPresentation([table], 800).compact, true);
    assert.equal(dashboardPresentation([table], 900).compact, false);
});
