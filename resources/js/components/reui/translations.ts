import type { TFunction } from 'i18next';
import type { CascaderLabels } from './cascader/cascader-types';
import type { DataGridI18nLabels } from './data-grid/data-grid-i18n';
import type { FilterLabels } from './filters/filters-types';

type Translate = TFunction<'common'>;

export function gridLabels(t: Translate): DataGridI18nLabels {
    return {
        ...t('grid.labels', { returnObjects: true }),
        unpinColumn: (title) => t('grid.unpin', { title }),
        paginationInfo: ({ from, to, count }) => t('grid.pagination', { from, to, count }),
        goToPage: (page) => t('grid.page', { page }),
        filterSelectedCount: (count) => t('selectedCount', { count }),
    };
}

export function cascaderLabels(t: Translate): CascaderLabels {
    const itemCount = (count: number) => t('items', { count });
    return {
        ...t('cascader.labels', { returnObjects: true }),
        rootLevel: t('cascader.root'),
        search: (name) => (name ? t('cascader.searchIn', { name }) : t('cascader.search')),
        selectedCount: (count) => t('selectedCount', { count }),
        removeChip: (name) => t('cascader.remove', { name }),
        itemCount,
        keyboardHint: (mode, dir) =>
            t(mode === 'columns' ? 'cascader.columns' : mode === 'tree' ? 'cascader.tree' : 'cascader.branch', {
                open: t(dir === 'rtl' ? 'cascader.left' : 'cascader.right'),
                back: t(dir === 'rtl' ? 'cascader.right' : 'cascader.left'),
            }),
        rootAnnouncement: (count) => t('cascader.rootAnnouncement', { items: itemCount(count) }),
        expandedAnnouncement: (name, count) => t('cascader.expanded', { name, items: itemCount(count) }),
        collapsedAnnouncement: (name) => t('cascader.collapsed', { name }),
        levelAnnouncement: (name, depth, count) => t('cascader.level', { name, depth, items: itemCount(count) }),
        resultsAnnouncement: (count) => t('results', { count }),
        maxReachedAnnouncement: (max) => t('cascader.max', { max }),
        cascadeAnnouncement: (name, count, selecting) =>
            t(selecting ? 'cascader.selected' : 'cascader.deselected', { name, items: itemCount(count) }),
    };
}

export function filterLabels(t: Translate): FilterLabels {
    return {
        ...t('filters.labels', { returnObjects: true }),
        moveToGroup: (position) => t('filters.moveToGroup', { position }),
        rowLabel: (name, depth) => t('filters.level', { name, depth }),
        groupLabel: (name, depth) => t('filters.level', { name, depth }),
        groupAnnouncement: (added) => t(added ? 'filters.groupAdded' : 'filters.groupRemoved'),
        reorderAnnouncement: (label, position, total) => t('filters.reordered', { label, position, total }),
        moveAnnouncement: (label, destination, position, total) =>
            t('filters.moved', { label, destination, position, total }),
        combinatorLabel: (word) => t('filters.combinator', { word }),
        chipMenu: (name) => t('filters.menu', { name }),
        filterLabel: (condition) => condition,
        exclusiveAnnouncement: (label, count) => t('filters.exclusive', { label, count }),
        itemCount: (count) => t('items', { count }),
        resultsAnnouncement: (count) => t('results', { count }),
        stepAnnouncement: (step, label) =>
            t(step === 'field' ? 'filters.field' : step === 'operator' ? 'filters.operator' : 'filters.value', {
                label,
            }),
        countAnnouncement: (count) => t('filters.applied', { count }),
        valueCount: (count) => t('selectedCount', { count }),
        valueDetail: (summary, values) => [summary, values.join(', ')].join(': '),
        valueRange: (from, to) => t('filters.range', { from, to }),
        rangeFrom: (name) => t('filters.from', { name }),
        rangeTo: (name) => t('filters.to', { name }),
        negated: (name) => t('filters.negated', { name }),
        issueSummary: (count) => t('filters.issues', { count }),
    };
}
