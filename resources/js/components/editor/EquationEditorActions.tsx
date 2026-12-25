import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setCodeSyntax } from './code-editor';
import { equationMode, equationModes } from './equation-mode';
import { SourceSelect } from './SourceSelect';
import type { SourceActionsProps } from './source-registry';

export default function EquationEditorActions({ element, view, update }: SourceActionsProps) {
    const { t } = useTranslation('editor');
    const [mode, setMode] = useState(() => equationMode(element.mode));
    return (
        <SourceSelect
            label={t('equationMode')}
            value={mode}
            onSelectedClose={() => view.current?.focus()}
            items={{ math: t('mathematics'), units: t('units'), chemistry: t('chemistry') }}
            onChange={(value) => {
                const next = equationMode(value);
                if (!view.current || next === mode || !update({ mode: next })) return;
                setCodeSyntax(view.current, equationModes[next]);
                setMode(next);
            }}
        />
    );
}
