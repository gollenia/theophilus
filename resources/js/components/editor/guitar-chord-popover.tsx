import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { GuitarChord } from './music';

const guitarStrings = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

export function GuitarChordPopover({ chord, diagram }: { chord: string; diagram: GuitarChord }) {
    const { t: tEditor } = useTranslation('editor');

    const fretted = diagram.frets.filter((fret): fret is number => fret !== null && fret > 0);
    const minFret = fretted.length ? Math.min(...fretted) : 1;
    const maxFret = fretted.length ? Math.max(...fretted) : 4;
    const shift = maxFret > 5 && minFret > 1 ? minFret - 1 : 0;
    const firstFret = diagram.baseFret + shift;
    const rows = Math.max(4, maxFret - shift);
    const left = 20;
    const top = 24;
    const stringGap = 16;
    const fretGap = 20;
    const bottom = top + rows * fretGap;

    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={200}
                closeDelay={300}
                render={
                    <button
                        type="button"
                        className="cursor-pointer rounded-sm text-left font-bold hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                        aria-label={tEditor('chordShow', { chord })}
                        onMouseDown={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                        }}
                        onClick={(event) => event.stopPropagation()}
                    />
                }
            >
                {chord}
            </PopoverTrigger>
            <PopoverContent side="top" className="w-auto gap-1 p-3" aria-label={tEditor('chordTitle', { chord })}>
                <p className="text-center text-sm font-semibold">{chord}</p>
                <svg
                    role="img"
                    aria-label={tEditor('chordTuning', { chord })}
                    width="120"
                    height={bottom + 8}
                    viewBox={`0 0 120 ${bottom + 8}`}
                    className="text-foreground"
                >
                    {firstFret > 1 && (
                        <text x="3" y={top + 14} fontSize="11" fill="currentColor">
                            {firstFret}
                        </text>
                    )}
                    {guitarStrings.map((name, index) => (
                        <line
                            key={name}
                            x1={left + index * stringGap}
                            y1={top}
                            x2={left + index * stringGap}
                            y2={bottom}
                            stroke="currentColor"
                            strokeWidth="1"
                        />
                    ))}
                    {Array.from({ length: rows + 1 }, (_, index) => top + index * fretGap).map((y) => (
                        <line
                            key={y}
                            x1={left}
                            y1={y}
                            x2={left + 5 * stringGap}
                            y2={y}
                            stroke="currentColor"
                            strokeWidth={y === top && firstFret === 1 ? 3 : 1}
                        />
                    ))}
                    {guitarStrings.map((name, index) => {
                        const fret = diagram.frets[index];
                        const x = left + index * stringGap;
                        if (fret === null || fret === 0)
                            return (
                                <text key={name} x={x} y="17" textAnchor="middle" fontSize="14" fill="currentColor">
                                    {fret === null ? '×' : '○'}
                                </text>
                            );
                        const y = top + (fret - shift - 0.5) * fretGap;
                        const finger = diagram.fingers[index];
                        return (
                            <g key={name}>
                                <circle cx={x} cy={y} r="6.5" fill="currentColor" />
                                {finger && (
                                    <text x={x} y={y + 3} textAnchor="middle" fontSize="8" className="fill-background">
                                        {finger}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                </svg>
            </PopoverContent>
        </Popover>
    );
}
