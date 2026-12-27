import { GuitarChordPopover } from '@/components/editor/guitar-chord-popover';
import type { formatMusic } from '@/components/editor/music';

export function MusicSongView({ song }: { song: ReturnType<typeof formatMusic> }) {
    return (
        <div data-song className="space-y-4 overflow-x-auto text-base">
            {song.title && (
                <p data-song-heading className="font-semibold">
                    {song.title}
                </p>
            )}
            {song.subtitle && <p data-song-heading>{song.subtitle}</p>}
            {song.paragraphs.map((paragraph, index) => (
                <div
                    data-song-section
                    key={paragraph.id}
                    className={`flex flex-col gap-4 ${index > 0 && paragraph.label ? 'pt-4' : ''}`}
                >
                    {paragraph.label && (
                        <p data-song-heading className="font-medium">
                            {paragraph.label}
                        </p>
                    )}
                    {paragraph.lines.map((line) => {
                        const hasChords = line.parts.some((part) => part.chords);
                        return (
                            <div data-song-line key={line.id} className="flex w-max whitespace-pre">
                                {line.parts.map((part) =>
                                    part.comment ? (
                                        <span key={part.id} className="italic">
                                            {part.lyrics}
                                        </span>
                                    ) : (
                                        <span key={part.id} className="inline-flex flex-col justify-end">
                                            {hasChords && (
                                                <strong className="min-h-[1.25em] font-bold">
                                                    {part.chords ? (
                                                        <span className="inline-block rounded bg-neutral-100 px-1 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100">
                                                            {part.diagram ? (
                                                                <GuitarChordPopover
                                                                    chord={part.chords}
                                                                    diagram={part.diagram}
                                                                />
                                                            ) : (
                                                                part.chords
                                                            )}
                                                        </span>
                                                    ) : (
                                                        '\u00a0'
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
