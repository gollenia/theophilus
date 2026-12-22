import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { highlightChordPro } from '@/components/editor/chordpro-highlight';
import { CodeEditor } from '@/components/editor/code-editor';
import { MusicImportView } from '@/components/editor/music-import-view';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export const musicKeys = [
    'C',
    'Db',
    'D',
    'Eb',
    'E',
    'F',
    'F#',
    'G',
    'Ab',
    'A',
    'Bb',
    'B',
    'Cm',
    'C#m',
    'Dm',
    'Ebm',
    'Em',
    'Fm',
    'F#m',
    'Gm',
    'G#m',
    'Am',
    'Bbm',
    'Bm',
];

export function MusicEditorDialog({
    open,
    onOpenChange,
    source,
    musicKey,
    onSourceChange,
    onKeyChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    source: string;
    musicKey: string | null;
    onSourceChange: (source: string) => void;
    onKeyChange: (key: string | null) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const inputId = useId();
    const keyId = useId();
    const [importing, setImporting] = useState(false);
    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) setImporting(false);
                onOpenChange(nextOpen);
            }}
        >
            <DialogContent
                className="flex h-[80vh] max-h-[90vh] flex-col gap-4 sm:max-w-5xl"
                onKeyDown={(event) => event.stopPropagation()}
            >
                <DialogHeader>
                    <DialogTitle>{importing ? tEditor('importLyrics') : tEditor('editMusicBlock')}</DialogTitle>
                    <DialogDescription>
                        {importing ? tEditor('chordConversionHint') : tEditor('editLyricsAndChordsInChordpro')}
                    </DialogDescription>
                </DialogHeader>
                {importing ? (
                    <MusicImportView
                        hasExistingSource={!!source.trim()}
                        onCancel={() => setImporting(false)}
                        onImport={(value, append) => {
                            const separator = source.endsWith('\n\n') ? '' : source.endsWith('\n') ? '\n' : '\n\n';
                            onSourceChange(append ? `${source}${separator}${value}` : value);
                            setImporting(false);
                        }}
                    />
                ) : (
                    <>
                        <div className="space-y-2">
                            <label htmlFor={keyId} className="block text-sm font-medium">
                                {tEditor('key')}
                            </label>
                            <select
                                id={keyId}
                                value={musicKey ?? ''}
                                className="w-full rounded-md border bg-background p-2 text-sm sm:max-w-xs"
                                onChange={(event) => onKeyChange(event.target.value || null)}
                            >
                                <option value="">{tEditor('useChordproKeyIfSpecified')}</option>
                                {musicKeys.map((key) => (
                                    <option key={key} value={key}>
                                        {key}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="flex min-h-0 flex-1 flex-col gap-2">
                            <label htmlFor={inputId} className="text-sm font-medium">
                                {tEditor('chordproText')}
                            </label>
                            <CodeEditor
                                id={inputId}
                                value={source}
                                placeholder={tEditor('cLyricsWithGChords')}
                                className="flex-1"
                                onChange={onSourceChange}
                                highlight={(text) =>
                                    highlightChordPro(text).map((token) => (
                                        <span
                                            key={token.start}
                                            className={
                                                token.kind === 'chord'
                                                    ? 'text-blue-700 dark:text-blue-400'
                                                    : token.kind === 'directive'
                                                      ? 'text-violet-700 dark:text-violet-400'
                                                      : token.kind === 'comment'
                                                        ? 'text-muted-foreground italic'
                                                        : undefined
                                            }
                                        >
                                            {token.text}
                                        </span>
                                    ))
                                }
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setImporting(true)}>
                                {tEditor('importLyrics')}
                            </Button>
                            <Button type="button" onClick={() => onOpenChange(false)}>
                                {tEditor('done')}
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
