import { Drawer } from '@base-ui/react/drawer';
import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { annotationColors } from './annotations';
import type { BlockCommand } from './block-menu';
import { useKeyboardEdge } from './use-keyboard-edge';

export type SheetMode = 'blocks' | 'color' | 'markerColor';

export function MobileBlockSheet({
    mode,
    groups,
    choose,
    paint,
    cancel,
}: {
    mode: SheetMode;
    groups: { label: string; items: BlockCommand[] }[];
    choose: (command: BlockCommand) => void;
    paint: (color: string | null) => void;
    cancel: () => void;
}) {
    const { t: tEditor } = useTranslation('editor');
    const titles = {
        blocks: tEditor('insertBlock'),
        color: tEditor('textColor'),
        markerColor: tEditor('backgroundColor'),
    };

    const [search, setSearch] = useState('');
    const viewport = useKeyboardEdge();
    const close = useRef<HTMLButtonElement>(null);
    const words = search.trim().toLocaleLowerCase('de').split(/\s+/);
    const results = groups
        .map(({ label, items }) => ({
            label,
            items: items.filter((item) => {
                const text = [label, item.label, item.value, item.hint, ...(item.keywords ?? [])]
                    .join(' ')
                    .toLocaleLowerCase('de');
                return words.every((word) => text.includes(word));
            }),
        }))
        .filter((group) => group.items.length);
    return (
        <Drawer.Root
            open
            swipeDirection="down"
            onOpenChange={(open) => {
                if (!open) cancel();
            }}
        >
            <Drawer.Portal>
                <Drawer.Backdrop className="fixed inset-0 z-50 bg-black/35" />
                <Drawer.Viewport
                    ref={viewport}
                    className="fixed inset-x-0 bottom-0 z-50 flex h-dvh items-end justify-center"
                >
                    <Drawer.Popup
                        initialFocus={close}
                        finalFocus={false}
                        style={{ height: mode === 'blocks' ? '92%' : undefined }}
                        className="flex max-h-[92%] w-full max-w-xl translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-2xl bg-background px-4 pb-[calc(0.75rem+var(--editor-safe-bottom,0px))] text-foreground shadow-xl outline-none transition-transform duration-200 data-swiping:transition-none data-starting-style:translate-y-full motion-reduce:transition-none"
                    >
                        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-neutral-300" />
                        <div className="flex shrink-0 items-center justify-between py-2">
                            <Drawer.Title className="font-semibold">{titles[mode]}</Drawer.Title>
                            <Drawer.Close
                                ref={close}
                                render={
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="size-11 bg-neutral-100 dark:bg-neutral-800"
                                        aria-label={tEditor('close')}
                                    />
                                }
                            >
                                <X />
                            </Drawer.Close>
                        </div>
                        {mode === 'blocks' ? (
                            <>
                                <Input
                                    type="search"
                                    aria-label={tEditor('searchBlocks')}
                                    placeholder={tEditor('blCkeSuchen')}
                                    className="mb-2 h-11 shrink-0 text-base"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                />
                                <Drawer.Content className="min-h-0 overflow-y-auto overscroll-contain">
                                    {results.length === 0 && (
                                        <p className="py-5 text-center text-sm text-muted-foreground">
                                            {tEditor('noResults')}
                                        </p>
                                    )}
                                    {results.map((group) => (
                                        <section key={group.label}>
                                            <h3 className="py-2 text-sm font-medium text-muted-foreground">
                                                {group.label}
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2">
                                                {group.items.map((item) => (
                                                    <Button
                                                        key={item.value}
                                                        type="button"
                                                        variant="ghost"
                                                        className="h-auto min-h-12 justify-start bg-neutral-100 px-3 text-left whitespace-normal dark:bg-neutral-800"
                                                        onClick={() => choose(item)}
                                                    >
                                                        <item.icon data-icon="inline-start" />
                                                        {item.label}
                                                    </Button>
                                                ))}
                                            </div>
                                        </section>
                                    ))}
                                </Drawer.Content>
                            </>
                        ) : (
                            <Drawer.Content className="overflow-y-auto overscroll-contain">
                                <Button
                                    variant="ghost"
                                    className="mb-3 h-11 w-full bg-neutral-100 dark:bg-neutral-800"
                                    onClick={() => paint(null)}
                                >
                                    {tEditor('removeColor')}
                                </Button>
                                <div className="grid grid-cols-6 gap-1">
                                    {Object.keys(annotationColors).map((name) => (
                                        <Button
                                            key={name}
                                            variant="ghost"
                                            aria-label={name}
                                            className="h-11 bg-neutral-100 dark:bg-neutral-800"
                                            onClick={() => paint(name)}
                                        >
                                            <span
                                                className="size-6 shrink-0 rounded-full border border-foreground/10"
                                                style={{
                                                    backgroundColor: `var(--editor-${mode === 'color' ? 'text' : 'marker'}-${name})`,
                                                }}
                                            />
                                        </Button>
                                    ))}
                                </div>
                            </Drawer.Content>
                        )}
                    </Drawer.Popup>
                </Drawer.Viewport>
            </Drawer.Portal>
        </Drawer.Root>
    );
}
