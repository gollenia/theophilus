import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaAsset } from '@/components/media/MediaAssetCard';
import { Button } from '@/components/ui/button';
import {
    Carousel,
    type CarouselApi,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from '@/components/ui/carousel';
import {
    Dialog,
    DialogClose,
    DialogDescription,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
} from '@/components/ui/dialog';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { preview } from '@/routes/media';

export function MediaLightbox({
    assets,
    initialAssetId,
    workspace,
    onClose,
}: {
    assets: MediaAsset[];
    initialAssetId: number;
    workspace: WorkspaceSummary;
    onClose: () => void;
}) {
    const { t: tLib } = useTranslation('library');

    const initialIndex = Math.max(
        0,
        assets.findIndex((asset) => asset.id === initialAssetId),
    );
    const [selectedIndex, setSelectedIndex] = useState(initialIndex);
    const [api, setApi] = useState<CarouselApi>();
    const selectedAsset = assets[selectedIndex];

    useEffect(() => {
        if (!api) return;
        const updateSelection = () => setSelectedIndex(api.selectedScrollSnap());
        updateSelection();
        api.on('select', updateSelection);
        api.on('reInit', updateSelection);
        return () => {
            api.off('select', updateSelection);
            api.off('reInit', updateSelection);
        };
    }, [api]);

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogPortal>
                <DialogOverlay className="bg-black/80" />
                <DialogPrimitive.Popup
                    className="fixed inset-0 z-50 flex flex-col text-white outline-none"
                    onKeyDown={(event) => {
                        if (event.defaultPrevented) return;
                        if (event.key === 'ArrowLeft') {
                            event.preventDefault();
                            api?.scrollPrev();
                        } else if (event.key === 'ArrowRight') {
                            event.preventDefault();
                            api?.scrollNext();
                        }
                    }}
                >
                    <DialogTitle className="sr-only">{tLib('preview')}</DialogTitle>
                    <DialogDescription className="sr-only">{tLib('swipe')}</DialogDescription>
                    <div className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-6">
                        <div className="min-w-0 flex-1" aria-live="polite">
                            <p className="truncate text-sm font-medium">{selectedAsset?.name}</p>
                            <p className="text-xs text-white/70">
                                {selectedIndex + 1} / {assets.length}
                            </p>
                        </div>
                        {selectedAsset && (
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-white hover:bg-white/15 hover:text-white"
                                render={
                                    <a
                                        href={preview.url({ workspace, mediaAsset: selectedAsset.id })}
                                        target="_blank"
                                        rel="noreferrer"
                                    />
                                }
                                aria-label={tLib('openOriginal')}
                            >
                                <ExternalLink />
                            </Button>
                        )}
                        <DialogClose
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="text-white hover:bg-white/15 hover:text-white"
                                />
                            }
                            aria-label={tLib('closePreview')}
                        >
                            <X />
                        </DialogClose>
                    </div>
                    <Carousel
                        opts={{ startIndex: initialIndex }}
                        setApi={setApi}
                        className="min-h-0 flex-1"
                        aria-label={tLib('images')}
                    >
                        <CarouselContent className="ml-0">
                            {assets.map((asset, index) => (
                                <CarouselItem key={asset.id} className="pl-0">
                                    <div className="flex h-[calc(100dvh-5rem)] items-center justify-center px-12 sm:px-16">
                                        {Math.abs(index - selectedIndex) <= 1 && (
                                            <img
                                                src={preview.url(
                                                    { workspace, mediaAsset: asset.id },
                                                    { query: { size: 'cover' } },
                                                )}
                                                alt={asset.name}
                                                draggable={false}
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        )}
                                    </div>
                                </CarouselItem>
                            ))}
                        </CarouselContent>
                        <CarouselPrevious
                            variant="ghost"
                            className="left-2 text-white hover:bg-white/15 hover:text-white disabled:opacity-30 sm:left-4"
                            aria-label={tLib('previousImage')}
                        />
                        <CarouselNext
                            variant="ghost"
                            className="right-2 text-white hover:bg-white/15 hover:text-white disabled:opacity-30 sm:right-4"
                            aria-label={tLib('nextImage')}
                        />
                    </Carousel>
                </DialogPrimitive.Popup>
            </DialogPortal>
        </Dialog>
    );
}
