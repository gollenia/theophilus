import { interactiveColorNames } from './interactive-colors.ts';
import { expressionType, type InteractiveExpression, interactiveExpression } from './interactive-expressions.ts';
import type { Spec } from './interactive-schema.ts';

export function validInteractiveSpec(spec: Spec): boolean {
    const nodes = Object.keys(spec.elements);
    if (nodes.length > 32 || Object.keys(spec.state).length > 20 || !Object.hasOwn(spec.elements, spec.root))
        return false;
    const visited = new Set<string>();
    function visit(id: string, depth: number): boolean {
        if (depth > 8 || visited.has(id) || !Object.hasOwn(spec.elements, id)) return false;
        visited.add(id);
        const node = spec.elements[id];
        if (node.type === 'Stack' || node.type === 'Columns' || node.type === 'Grid' || node.type === 'Info')
            return node.children.every((child) => visit(child, depth + 1));
        const getState = (pathValue: string) => spec.state[pathValue.slice(1)];
        if ('visible' in node && node.visible) {
            if ('$state' in node.visible && typeof getState(node.visible.$state) !== typeof node.visible.eq)
                return false;
            if ('$value' in node.visible && expressionType(node.visible.$value, spec.state) !== 'boolean') return false;
        }
        const numeric = (value: InteractiveExpression): boolean => expressionType(value, spec.state) === 'number';
        if (node.type === 'Slider' || node.type === 'NumberInput') {
            const current = getState(node.props.value.$bindState);
            return (
                node.props.min < node.props.max &&
                typeof current === 'number' &&
                current >= node.props.min &&
                current <= node.props.max
            );
        }
        if (node.type === 'Switch' || node.type === 'Checkbox')
            return typeof getState(node.props.checked.$bindState) === 'boolean';
        if (node.type === 'TextInput' || node.type === 'DateInput')
            return typeof getState(node.props.value.$bindState) === 'string';
        if (node.type === 'TextQuiz' || node.type === 'Cloze')
            return typeof getState(node.props.value.$bindState) === 'string';
        if (node.type === 'MultiQuiz') {
            const current = getState(node.props.value.$bindState);
            const available = node.props.options.map((option) => option.value);
            return (
                Array.isArray(current) &&
                current.every((value) => typeof value === 'string' && available.includes(value)) &&
                new Set(node.props.correct).size === node.props.correct.length &&
                node.props.correct.every((value) => available.includes(value))
            );
        }
        if (node.type === 'Button') return typeof getState(node.props.target) === typeof node.props.value;
        if (node.type === 'Select' || node.type === 'Quiz') {
            const current = getState(node.props.value.$bindState);
            return (
                typeof current === 'string' &&
                (current === '' || node.props.options.some((option) => option.value === current)) &&
                (node.type !== 'Quiz' || node.props.options.some((option) => option.value === node.props.correct))
            );
        }
        if (node.type === 'Result') return numeric(node.props.value);
        if (node.type === 'DynamicText')
            return ['number', 'string', 'boolean'].includes(expressionType(node.props.value, spec.state) ?? '');
        if (node.type === 'Progress') return numeric(node.props.value);
        if (node.type === 'Chart') return node.props.points.every((point) => numeric(point.value));
        if (node.type === 'Scatter')
            return (
                new Set(node.props.points.map((point) => point.id)).size === node.props.points.length &&
                node.props.points.every((point) => numeric(point.x) && numeric(point.y))
            );
        if (node.type === 'FunctionGraph') {
            if (node.props.min >= node.props.max) return false;
            try {
                const expression = interactiveExpression.safeParse(JSON.parse(node.props.expression));
                return expression.success && expressionType(expression.data, { ...spec.state, x: 0 }) === 'number';
            } catch {
                return false;
            }
        }
        if (node.type === 'Svg') {
            if (new Set(node.props.shapes.map((shape) => shape.id)).size !== node.props.shapes.length) return false;
            return node.props.shapes.every((shape) =>
                Object.entries(shape).every(
                    ([key, value]) =>
                        (key === 'points' &&
                            Array.isArray(value) &&
                            value.every((point) => numeric(point.x) && numeric(point.y))) ||
                        (['fill', 'stroke'].includes(key) &&
                            ((typeof value === 'string' &&
                                interactiveColorNames.includes(value as (typeof interactiveColorNames)[number])) ||
                                (typeof value !== 'string' &&
                                    expressionType(value as InteractiveExpression, spec.state) === 'string'))) ||
                        ['id', 'type', 'text'].includes(key) ||
                        value === undefined ||
                        numeric(value as InteractiveExpression),
                ),
            );
        }
        if (node.type === 'DataTable') {
            const rows = getState('$state' in node.props.rows ? node.props.rows.$state : node.props.rows.$bindState);
            return (
                (!node.props.editable || '$bindState' in node.props.rows) &&
                Array.isArray(rows) &&
                rows.every((value) => value && typeof value === 'object' && !Array.isArray(value)) &&
                new Set(node.props.columns.map((column) => column.key)).size === node.props.columns.length
            );
        }
        if (node.type === 'Repeat') {
            const items = getState(node.props.items.$state);
            return (
                Array.isArray(items) && items.every((value) => typeof value === 'string' || typeof value === 'number')
            );
        }
        return true;
    }
    return visit(spec.root, 0) && visited.size === nodes.length;
}
