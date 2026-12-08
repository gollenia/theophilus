import { GuitarChordPopover } from '@/components/editor/guitar-chord-popover';
import type { formatMusic } from '@/components/editor/music';

export function MusicSongView({ song }: { song: ReturnType<typeof formatMusic> }) {
    return (
        <div className="space-y-4 overflow-x-auto text-sm">
            {song.title && <p className="font-semibold">{song.title}</p>}
            {song.subtitle && <p>{song.subtitle}</p>}
            {song.paragraphs.map((paragraph) => (
                <div key={paragraph.id}>
                    {paragraph.label && <p className="font-medium">{paragraph.label}</p>}
                    {paragraph.lines.map((line) => {
                        const hasChords = line.parts.some((part) => part.chords);
                        return (
                            <div key={line.id} className="flex w-max whitespace-pre">
                                {line.parts.map((part) =>
                                    part.comment ? (
                                        <span key={part.id} className="italic">
                                            {part.lyrics}
                                        </span>
                                    ) : (
                                        <span key={part.id} className="inline-flex flex-col justify-end">
                                            {hasChords && (
                                                <strong className="min-h-[1.25em] font-bold">
                                                    {part.diagram ? (
                                                        <GuitarChordPopover
                                                            chord={part.chords}
                                                            diagram={part.diagram}
                                                        />
                                                    ) : (
                                                        part.chords || '\u00a0'
                                                    )}
                                                </strong>
                                            )}
                                            <span>{part.lyrics || '\u00a0'}</span>
                                        </span>
                                    ),
                                )}
                            </div>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}
