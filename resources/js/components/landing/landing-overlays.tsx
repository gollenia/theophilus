import { MessageCircle, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type Offer = { title: string; description: string } | null;
type Props = {
    enabled: boolean;
    cookieVisible: boolean;
    onCookieClose: () => void;
    chatOpen: boolean;
    onChatToggle: () => void;
    offer: Offer;
    onOfferClose: () => void;
    onOffer: (title: string) => void;
};
export function LandingOverlays({
    enabled,
    cookieVisible,
    onCookieClose,
    chatOpen,
    onChatToggle,
    offer,
    onOfferClose,
    onOffer,
}: Props) {
    return (
        <>
            {enabled && cookieVisible && (
                <aside
                    aria-label="Fiktiver Cookie-Hinweis"
                    className="fixed right-4 bottom-4 left-4 z-40 w-auto max-w-[390px] rounded-xl border border-[#e9e3f0] bg-white p-5 text-[#292038] shadow-[0_16px_50px_rgba(47,30,73,0.2)] sm:right-auto sm:bottom-5 sm:left-5"
                >
                    <button
                        type="button"
                        aria-label="Hinweis schließen"
                        onClick={onCookieClose}
                        className="absolute top-3 right-3 rounded p-1 text-[#a399ac] hover:bg-[#f5f2f9]"
                    >
                        <X className="size-4" />
                    </button>
                    <div className="mb-2 flex size-9 items-center justify-center rounded-full bg-[#f2ebff] text-lg">
                        🍪
                    </div>
                    <h2 className="text-sm font-bold">Your privacy matters to us.</h2>
                    <p className="mt-2 text-xs leading-5 text-[#82778c]">
                        Wir würden deine Daten gerne mit 1.847 Partnern teilen. Zum Glück ist das hier nur Satire.
                    </p>
                    <div className="mt-4 grid gap-2">
                        <button
                            type="button"
                            onClick={onCookieClose}
                            className="rounded-md bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1]"
                        >
                            Alle akzeptieren & glücklich sein
                        </button>
                        <button
                            type="button"
                            onClick={() => onOffer('847 Einstellungen')}
                            className="rounded-md border border-[#e7e1ef] px-3 py-2.5 text-xs font-medium hover:bg-[#f8f6fb]"
                        >
                            847 Einstellungen verwalten
                        </button>
                        <button type="button" onClick={onCookieClose} className="p-1 text-xs text-[#8d8297] underline">
                            Ablehnen
                        </button>
                    </div>
                </aside>
            )}
            {enabled && (
                <div className="fixed right-5 bottom-5 z-30">
                    <button
                        type="button"
                        aria-expanded={chatOpen}
                        onClick={onChatToggle}
                        className="flex items-center gap-2 rounded-full bg-[#2b2040] px-4 py-3 text-xs font-semibold text-white shadow-xl hover:bg-[#403052]"
                    >
                        <MessageCircle className="size-4" /> Ask Theophilus AI{' '}
                        <Sparkles className="size-3 text-violet-300" />
                    </button>
                    {chatOpen && (
                        <div className="absolute right-0 bottom-14 w-64 rounded-xl border border-[#eae5f1] bg-white p-5 text-[#292038] shadow-xl">
                            <p className="font-semibold">Hallo, ich bin hilfreich!</p>
                            <p className="mt-2 text-sm leading-6 text-[#81758d]">
                                Ich habe deine Frage analysiert. Die Lösung ist ein Upgrade.
                            </p>
                            <button
                                type="button"
                                onClick={() => onOffer('AI Ultra')}
                                className="mt-4 rounded-md bg-[#7046e8] px-4 py-2 text-xs font-semibold text-white"
                            >
                                Upgrade
                            </button>
                        </div>
                    )}
                </div>
            )}
            <Dialog
                open={enabled && offer !== null}
                onOpenChange={(open) => {
                    if (!open) onOfferClose();
                }}
            >
                <DialogContent className="border-[#e8e1f1] bg-white text-[#292038] sm:max-w-md">
                    <DialogHeader>
                        <span className="mb-2 w-fit rounded-full bg-[#f0eaff] px-3 py-1 text-[10px] font-bold tracking-wider text-[#7046e8]">
                            EXCLUSIVE OFFER
                        </span>
                        <DialogTitle className="font-serif text-3xl">{offer?.title}</DialogTitle>
                        <DialogDescription className="leading-6 text-[#81758d]">{offer?.description}</DialogDescription>
                    </DialogHeader>
                    <p className="text-xs text-[#a59aaa]">
                        Nur Satire. Es wird nichts gekauft und nichts abgeschlossen.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <DialogClose render={<Button className="bg-[#7046e8] text-white hover:bg-[#5e35d1]" />}>
                            Jetzt nichts kaufen
                        </DialogClose>
                        <DialogClose render={<Button variant="ghost" />}>Vielleicht später</DialogClose>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
