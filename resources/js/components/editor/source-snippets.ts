import { snippet } from '@codemirror/autocomplete';
import type { EditorView } from '@codemirror/view';
import type { resources } from '@/i18n/resources';

type CommandName = keyof typeof resources.de.snippets;
export type SourceSnippet = {
    label: CommandName;
    symbol?: string;
    template: string;
    line?: boolean;
    flowchart?: boolean;
    selectionField?: number;
};

export type SourceTools = {
    groups: SourceSnippet[][];
    more: SourceSnippet[];
    greek?: SourceSnippet[];
};

function section(label: CommandName, name: string): SourceSnippet {
    return { label, line: true, template: `{start_of_${name}}\n#{1}\n{end_of_${name}}` };
}
export const chordTools: SourceTools = {
    groups: [
        [section('verse', 'verse'), section('chorus', 'chorus'), section('bridge', 'bridge')],
        [section('intro', 'intro'), section('outro', 'outro')],
        [{ label: 'chord', template: '[#{1:C}]' }],
    ],
    more: [
        section('solo', 'solo'),
        { label: 'songTitle', line: true, template: '{title: #{1}}' },
        { label: 'subtitle', line: true, template: '{subtitle: #{1}}' },
        { label: 'comment', line: true, template: '{comment: #{1}}' },
        { label: 'capo', line: true, template: '{capo: #{1:1}}' },
    ],
};

function flow(label: CommandName, template: string, selectionField = 1): SourceSnippet {
    return { label, template, line: true, flowchart: true, selectionField };
}
export const mermaidTools: SourceTools = {
    groups: [
        [flow('node', '#{2:A}[#{1:Text}]'), flow('edge', '#{1:A} --> #{2:B}'), flow('decision', '#{2:B}{#{1:?}}')],
        [
            flow('group', 'subgraph #{1:G}\n    #{2:A --> B}\nend', 2),
            { label: 'comment', line: true, template: '%% #{1}' },
        ],
    ],
    more: [
        flow('roundNode', '#{2:A}(#{1:Text})'),
        flow('labelledEdge', '#{1:A} -->|#{2:Text}| #{3:B}'),
        flow('dottedEdge', '#{1:A} -.-> #{2:B}'),
        flow('terminal', '#{2:A}([#{1:Text}])'),
    ],
};

function symbol(label: CommandName, symbol: string, template: string, selectionField = 1): SourceSnippet {
    return { label, symbol, template, selectionField };
}

export const mathTools: SourceTools = {
    groups: [
        [
            symbol('fraction', 'ᵃ⁄ᵦ', '\\frac{#{1}}{#{2}}'),
            symbol('root', '√x', '\\sqrt{#{1}}'),
            symbol('power', 'x²', '{#{1:x}}^{#{2:2}}'),
            symbol('index', 'x₂', '{#{1:x}}_{#{2:2}}'),
        ],
        [
            symbol('sum', '∑', '\\sum_{#{1:i=1}}^{#{2:n}} #{3}', 3),
            symbol('integral', '∫', '\\int_{#{1:a}}^{#{2:b}} #{3}\\,d#{4:x}', 3),
            symbol('infinity', '∞', '\\infty '),
        ],
    ],
    greek: [
        symbol('alpha', 'α', '\\alpha '),
        symbol('beta', 'β', '\\beta '),
        symbol('gamma', 'γ', '\\gamma '),
        symbol('delta', 'Δ', '\\Delta '),
        symbol('theta', 'θ', '\\theta '),
        symbol('lambda', 'λ', '\\lambda '),
        symbol('mu', 'μ', '\\mu '),
        symbol('pi', 'π', '\\pi '),
        symbol('sigma', 'σ', '\\sigma '),
        symbol('omega', 'Ω', '\\Omega '),
    ],
    more: [
        symbol('brackets', '( )', '\\left(#{1}\\right)'),
        symbol('vector', 'v⃗', '\\vec{#{1:v}}'),
        symbol('limit', 'lim', '\\lim_{#{1:x} \\to #{2:0}} #{3}', 3),
        symbol('matrix', '[ ]', '\\begin{pmatrix}#{1:a} & #{2:b} \\\\ #{3:c} & #{4:d}\\end{pmatrix}'),
        symbol('plusMinus', '±', '\\pm '),
        symbol('times', '×', '\\times '),
    ],
};
export const chemistryTools: SourceTools = {
    groups: [
        [
            symbol('reaction', '→', '#{1} -> #{2}'),
            symbol('equilibrium', '⇌', '#{1} <=> #{2}'),
            symbol('condition', '⟶', '#{1} ->[#{2}] #{3}'),
        ],
        [
            symbol('atomCount', 'H₂', '#{1:H}#{2:2}'),
            symbol('charge', 'Na⁺', '#{1:Na}^{#{2:+}}'),
            symbol('state', '(aq)', '#{1}(#{2:aq})'),
        ],
    ],
    more: [
        symbol('isotope', '¹⁴C', '^{#{2:14}}_{#{3:6}}#{1:C}'),
        symbol('doubleBond', 'C=C', '#{1:C}=#{2:C}'),
        symbol('tripleBond', 'N≡N', '#{1:N}##{2:N}'),
        symbol('precipitate', '↓', '#{1} v'),
        symbol('gas', '↑', '#{1} ^'),
    ],
};
export const unitTools: SourceTools = {
    groups: [
        [
            symbol('metre', 'm', '#{1:1} m'),
            symbol('mass', 'kg', '#{1:1} kg'),
            symbol('time', 's', '#{1:1} s'),
            symbol('temperature', '°C', '#{1:25} °C'),
        ],
        [
            symbol('speed', 'm/s', '#{1:1} m/s'),
            symbol('acceleration', 'm/s²', '#{1:9.81} m/s^2'),
            symbol('scientific', '×10ⁿ', '#{1:1}e#{2:3} #{3:m}'),
        ],
    ],
    more: [
        symbol('area', 'm²', '#{1:1} m^2'),
        symbol('volume', 'm³', '#{1:1} m^3'),
        symbol('force', 'N', '#{1:1} N'),
        symbol('energy', 'J', '#{1:1} J'),
        symbol('pressure', 'Pa', '#{1:1} Pa'),
        symbol('concentration', 'mol/L', '#{1:1} mol/L'),
    ],
};

export function insertSourceSnippet(view: EditorView, tool: SourceSnippet) {
    const { state } = view;
    if (state.readOnly) return;
    const { from, to } = state.selection.main;
    let template = tool.template;
    if (from !== to) {
        // Keep selected text literal, including nested LaTeX braces and snippet-like text.
        const selected = state.sliceDoc(from, to).replace(/[{}]/g, '\\$&');
        template = template.replace(/#\{(\d+)(?::[^{}]*)?\}/g, (field, index) =>
            Number(index) === (tool.selectionField ?? 1) ? selected : field,
        );
    }
    if (tool.flowchart && !state.doc.toString().trim()) template = `flowchart LR\n    ${template}`;
    if (tool.line) {
        if (state.doc.lineAt(from).from !== from) template = `\n${template}`;
        if (state.doc.lineAt(to).to !== to) template += '\n';
    }
    snippet(`${template}#{0}`)(view, null, from, to);
    view.focus();
}
