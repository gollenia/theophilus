import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcGridItemWHPx } from 'react-grid-layout/core';
import { dashboardGridGap, normalizeDashboardLayout } from '../../resources/js/components/dashboard/dashboardGrid.ts';

test('one grid step matches the gap and stacked widgets align with a larger widget', () => {
    const height = (units: number) => calcGridItemWHPx(units, 0, dashboardGridGap);
    assert.equal(height(5) - height(4), dashboardGridGap);
    assert.equal(height(4) + dashboardGridGap + height(6), height(10));
});

test('converts old positions and heights once while preserving their approximate pixels', () => {
    const [widget] = normalizeDashboardLayout([{ y: 3, h: 5 }]);
    assert.equal(widget.grid_version, 2);
    assert.ok(Math.abs(widget.y * dashboardGridGap - 3 * 62) <= 6);
    assert.ok(Math.abs((widget.h - 1) * dashboardGridGap - (5 * 50 + 4 * 12)) <= 6);
    assert.deepEqual(normalizeDashboardLayout([widget]), [widget]);
});
