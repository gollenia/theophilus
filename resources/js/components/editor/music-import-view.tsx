import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { importChordSheet } from '@/components/editor/chord-sheet-import';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

export function MusicImportView({
    hasExistingSource,
    hasArrangement,
    onCancel,
    onImport,
}: {
    hasExistingSource: boolean;
    hasArrangement?: boolean;
    onCancel: () => void;
    onImport: (value: string, append: boolean) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const id = useId();
    const [input, setInput] = useState('');
    const result = useMemo(() => {
        try {
            return { value: importChordSheet(input), error: '' };
        } catch {
            return { value: '', error: tEditor('textConversionFailed') };
        }
    }, [input, tEditor]);

    return (
        <>
            <p className="text-sm text-muted-foreground">{tEditor('pasteChordsAndLyricsLineBy')}</p>
            <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-2">
                <div className="flex min-h-0 flex-col gap-2">
                    <label htmlFor={id} className="text-sm font-medium">
                        {tEditor('template')}
                    </label>
                    <Textarea
                        id={id}
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        placeholder={tEditor('cGLyricsWithChords')}
                        spellCheck={false}
                        wrap="off"
                        className="min-h-32 flex-1 resize-none overflow-auto font-mono text-sm whitespace-pre"
                    />
                </div>
                <div className="flex min-h-0 flex-col gap-2">
                    <p className="text-sm font-medium">{tEditor('chordproPreview')}</p>
                    <pre className="min-h-32 flex-1 overflow-auto rounded-md border bg-muted/30 p-3 font-mono text-sm whitespace-pre">
                        {result.value}
                    </pre>
                </div>
            </div>
            {result.error && (
                <p role="alert" className="text-sm text-destructive">
                    {result.error}
                </p>
            )}
            {hasArrangement && <p className="text-sm text-muted-foreground">{tEditor('songReplaceWarning')}</p>}
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onCancel}>
                    {tEditor('cancel')}
                </Button>
                {hasExistingSource && (
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!result.value}
                        onClick={() => onImport(result.value, true)}
                    >
                        {tEditor('append')}
                    </Button>
                )}
                <Button type="button" disabled={!result.value} onClick={() => onImport(result.value, false)}>
                    {hasExistingSource ? tEditor('replaceText') : tEditor('apply')}
                </Button>
            </DialogFooter>
        </>
    );
}
