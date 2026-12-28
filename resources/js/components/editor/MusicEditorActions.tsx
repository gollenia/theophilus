import { Import } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { replaceSong, songState } from './music-history';
import { MusicImportView } from './music-import-view';
import { musicKeys } from './music-keys';
import { SourceSelect } from './SourceSelect';
import type { SourceActionsProps } from './source-registry';

export default function MusicEditorActions({ element, view, update }: SourceActionsProps) {
    const { t } = useTranslation('editor');
    const [importing, setImporting] = useState(false);
    const [key, setKey] = useState(() =>
        typeof element.musicKey === 'string' && musicKeys.includes(element.musicKey) ? element.musicKey : 'auto',
    );
    const items = { auto: t('autoKey'), ...Object.fromEntries(musicKeys.map((key) => [key, key])) };
    return (
        <>
            <SourceSelect
                label={t('key')}
                items={items}
                value={key}
                onChange={(value) => {
                    if (update({ musicKey: value === 'auto' ? null : value })) setKey(value);
                }}
            />
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('importLyrics')}
                title={t('importLyrics')}
                onClick={() => setImporting(true)}
            >
                <Import />
            </Button>
            {importing && (
                <Dialog open onOpenChange={setImporting}>
                    <DialogContent className="flex h-[80vh] max-h-[90vh] flex-col gap-4 sm:max-w-5xl">
                        <DialogHeader>
                            <DialogTitle>{t('importLyrics')}</DialogTitle>
                            <DialogDescription>{t('chordConversionHint')}</DialogDescription>
                        </DialogHeader>
                        <MusicImportView
                            hasArrangement={!!view.current?.state.field(songState).arrangement}
                            hasExistingSource={!!view.current?.state.doc.toString().trim()}
                            onCancel={() => setImporting(false)}
                            onImport={(value, append) => {
                                const cm = view.current;
                                if (!cm) return;
                                const text = cm.state.doc.toString();
                                const separator = text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n';
                                cm.dispatch({
                                    ...(!append ? replaceSong() : {}),
                                    changes: {
                                        from: append ? text.length : 0,
                                        to: text.length,
                                        insert: append ? separator + value : value,
                                    },
                                });
                                setImporting(false);
                                cm.focus();
                            }}
                        />
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}
