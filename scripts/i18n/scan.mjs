import ts from 'typescript';

const attributes = new Set([
    'alt',
    'aria-label',
    'aria-description',
    'title',
    'placeholder',
    'description',
    'label',
    'children',
    'confirmLabel',
    'cancelLabel',
    'searchPlaceholder',
    'emptyText',
]);
const calls =
    /^(?:(?:window\.)?(?:alert|confirm|prompt)|toast(?:\.(?:error|success|warning|info|message|loading))?|confirmDialog|showConfirm)$/;

export function scan(path, source) {
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
    const lines = source.split(/\r?\n/);
    const results = [];
    function record(node, context, text) {
        const value = text.trim().replace(/\s+/gu, ' ');
        if (!/\p{L}/u.test(value)) return;
        const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line;
        if (/^\s*(?:\/\/|\{\/\*)\s*i18n-ignore-next-line:\s*\p{L}/u.test(lines[line - 1] ?? '')) return;
        results.push({ line: line + 1, key: `${context} | ${value}` });
    }
    function literal(node, context) {
        if (!node) return;
        if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) record(node, context, node.text);
        else if (ts.isJsxExpression(node)) literal(node.expression, context);
        else if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) literal(node.expression, context);
        else if (ts.isTemplateExpression(node)) {
            literal(node.head, context);
            for (const span of node.templateSpans) {
                literal(span.expression, context);
                literal(span.literal, context);
            }
        } else if (ts.isConditionalExpression(node)) {
            literal(node.whenTrue, context);
            literal(node.whenFalse, context);
        } else if (ts.isBinaryExpression(node)) {
            if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) literal(node.left, context);
            if (
                [
                    ts.SyntaxKind.AmpersandAmpersandToken,
                    ts.SyntaxKind.BarBarToken,
                    ts.SyntaxKind.QuestionQuestionToken,
                    ts.SyntaxKind.PlusToken,
                ].includes(node.operatorToken.kind)
            )
                literal(node.right, context);
        } else if (ts.isObjectLiteralExpression(node)) {
            for (const prop of node.properties) {
                if (
                    ts.isPropertyAssignment(prop) &&
                    (attributes.has(prop.name.text) || ['message', 'action', 'cancel'].includes(prop.name.text))
                )
                    literal(prop.initializer, `${context}.${prop.name.text}`);
            }
        }
    }
    function visit(node) {
        if (ts.isJsxAttribute(node) && attributes.has(node.name.getText(file))) {
            literal(node.initializer, `${node.parent.parent.tagName.getText(file)}.${node.name.getText(file)}`);
        } else if (
            (ts.isJsxExpression(node) || ts.isJsxText(node)) &&
            (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
        ) {
            literal(
                node,
                ts.isJsxFragment(node.parent) ? 'Fragment' : node.parent.openingElement.tagName.getText(file),
            );
        } else if (ts.isCallExpression(node)) {
            const name = node.expression.getText(file);
            if (calls.test(name)) {
                literal(node.arguments[0], name);
                if (node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1]))
                    literal(node.arguments[1], name);
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(file);
    return results;
}
