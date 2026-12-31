import {
    ArrowDownFromLine,
    ChevronsLeftRight,
    Columns2,
    Maximize,
    Minimize,
    Minus,
    Pause,
    Plus,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { type RefObject, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readingProgress } from '@/components/editor/static/presentation-time';
import { PresentationTimer } from '@/components/editor/static/presentation-timer';
import { Button } from '@/components/ui/button';
import { DialogClose } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import { useFormatters } from '@/i18n';
import { maxSpeed, minSpeed, savedSpeed, speedKey, startAutoscroll } from './presentation-autoscroll';

type ViewControls = {
    textScale: number;
    setTextScale: (value: number) => void;
    fullWidth: boolean;
    setFullWidth: (value: boolean) => void;
    twoColumns: boolean;
    setTwoColumns: (value: boolean) => void;
    fullscreen: boolean;
    fullscreenPending: boolean;
    toggleFullscreen: () => void;
};

function ViewControls({
    textScale,
    setTextScale,
    fullWidth,
    setFullWidth,
    twoColumns,
    setTwoColumns,
    fullscreen,
    fullscreenPending,
    toggleFullscreen,
}: ViewControls) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <>
            <fieldset aria-label={tEditor('textSize')} className="flex items-center gap-1">
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={tEditor('decreaseTextSize')}
                    disabled={textScale <= 70}
                    onClick={() => setTextScale(Math.max(70, textScale - 10))}
                >
                    <Minus />
                </Button>
                <span className="min-w-12 text-center text-xs tabular-nums" aria-live="polite">
                    {textScale} %
                </span>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={tEditor('increaseTextSize')}
                    disabled={textScale >= 200}
                    onClick={() => setTextScale(Math.min(200, textScale + 10))}
                >
                    <Plus />
                </Button>
            </fieldset>
            <Button
                type="button"
                variant={fullWidth ? 'secondary' : 'ghost'}
                size="icon-sm"
                aria-label={tEditor('fullWidth')}
                aria-pressed={fullWidth}
                title={tEditor('fullWidth')}
                onClick={() => setFullWidth(!fullWidth)}
            >
                <ChevronsLeftRight aria-hidden="true" />
            </Button>
            <Button
                type="button"
                variant={twoColumns ? 'secondary' : 'ghost'}
                size="icon-sm"
                aria-label={tEditor('twoColumnLayout')}
                aria-pressed={twoColumns}
                title={tEditor('twoColumnLayout')}
                onClick={() => setTwoColumns(!twoColumns)}
            >
                <Columns2 aria-hidden="true" />
            </Button>
            <Button
                type="button"
                variant={fullscreen ? 'secondary' : 'ghost'}
                size="icon-sm"
                aria-label={fullscreen ? tEditor('exitFullScreen') : tEditor('enterFullScreen')}
                title={fullscreen ? tEditor('exitFullScreen') : tEditor('enterFullScreen')}
                aria-pressed={fullscreen}
                disabled={fullscreenPending}
                onClick={toggleFullscreen}
            >
                {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
            </Button>
        </>
    );
}

function ReadingProgress({
    setCanScroll,
    scrollRef,
    contentRef,
}: {
    setCanScroll: (value: boolean) => void;
    scrollRef: RefObject<HTMLDivElement | null>;
    contentRef: RefObject<HTMLElement | null>;
}) {
    const { t: tEditor } = useTranslation('editor');

    const [progress, setProgress] = useState(0);
    const [showPercent, setShowPercent] = useState(false);
    useEffect(() => {
        const scroll = scrollRef.current;
        if (!scroll) return;
        let frame = 0;
        const update = () => {
            setProgress(readingProgress(scroll.scrollTop, scroll.scrollHeight, scroll.clientHeight));
            setCanScroll(scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 0.5);
        };
        const schedule = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(update);
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(scroll);
        if (contentRef.current) observer.observe(contentRef.current);
        scroll.addEventListener('scroll', schedule, { passive: true });
        update();
        return () => {
            window.cancelAnimationFrame(frame);
            observer.disconnect();
            scroll.removeEventListener('scroll', schedule);
        };
    }, [scrollRef, contentRef, setCanScroll]);
    return (
        <button
            type="button"
            className="group absolute inset-x-0 bottom-0 z-10 h-3 translate-y-1/2 cursor-default focus-visible:outline-2 focus-visible:outline-ring"
            aria-label={tEditor('readingProgress', { value: progress })}
            onClick={() => setShowPercent((current) => !current)}
            onBlur={() => setShowPercent(false)}
        >
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-neutral-300 dark:bg-neutral-700">
                <span
                    className="block h-full bg-sky-500 transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                />
            </span>
            <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-3 right-2 rounded-md bg-foreground px-2 py-1 text-xs tabular-nums text-background shadow-sm ${showPercent ? '' : 'invisible group-hover:visible group-focus-visible:visible'}`}
            >
                {progress} %
            </span>
        </button>
    );
}

export function PresentationToolbar({
    scrollRef,
    contentRef,
    ...controls
}: ViewControls & { scrollRef: RefObject<HTMLDivElement | null>; contentRef: RefObject<HTMLElement | null> }) {
    const { t: tEditor } = useTranslation('editor');

    const { number } = useFormatters();
    const [canScroll, setCanScroll] = useState(false);
    const [running, setRunning] = useState(false);
    const [speed, setSpeed] = useState(savedSpeed);
    useEffect(() => {
        if (!running || !scrollRef.current) return;
        return startAutoscroll(scrollRef.current, speed, () => setRunning(false));
    }, [running, scrollRef, speed]);
    const action = running ? tEditor('pauseAutoscroll') : tEditor('startAutoscroll');
    const tempo = tEditor('scrollPixelsPerSecond', { value: number(speed) });
    const slider = (
        <Slider
            min={minSpeed}
            max={maxSpeed}
            step={1}
            value={speed}
            aria-label={tEditor('scrollSpeed')}
            aria-valuetext={tempo}
            onValueChange={(value) => {
                if (typeof value !== 'number') return;
                setSpeed(value);
                try {
                    localStorage.setItem(speedKey, String(value));
                } catch {
                    // The speed still applies for this presentation.
                }
            }}
        />
    );

    return (
        <header className="sticky top-0 z-10 flex min-h-12 items-center justify-between gap-2 bg-background px-3 py-2 sm:px-4">
            <PresentationTimer />
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <Button
                    type="button"
                    size="icon-sm"
                    variant={running ? 'secondary' : 'ghost'}
                    aria-label={action}
                    title={action}
                    disabled={!canScroll && !running}
                    onClick={() => setRunning(!running)}
                >
                    {running ? <Pause aria-hidden="true" /> : <ArrowDownFromLine aria-hidden="true" />}
                </Button>
                <div className="hidden items-center gap-2 pr-2 md:flex" title={tEditor('scrollSpeed')}>
                    <div className="w-20">{slider}</div>
                    <span className="text-xs tabular-nums text-muted-foreground">{tempo}</span>
                </div>
                <div className="hidden items-center gap-1 md:flex">
                    <ViewControls {...controls} />
                </div>
                <Popover>
                    <PopoverTrigger
                        render={
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="md:hidden"
                                aria-label={tEditor('viewSettings')}
                            />
                        }
                    >
                        <SlidersHorizontal />
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-auto gap-3">
                        <PopoverTitle>{tEditor('view')}</PopoverTitle>
                        <div className="flex flex-wrap items-center gap-1">
                            <ViewControls {...controls} />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-sm">
                            {tEditor('scrollSpeed')} <span className="text-muted-foreground tabular-nums">{tempo}</span>
                        </div>
                        {slider}
                    </PopoverContent>
                </Popover>
                <DialogClose
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={tEditor('closePresentationMode')}
                        />
                    }
                >
                    <X aria-hidden="true" />
                </DialogClose>
            </div>
            <ReadingProgress setCanScroll={setCanScroll} scrollRef={scrollRef} contentRef={contentRef} />
        </header>
    );
}
