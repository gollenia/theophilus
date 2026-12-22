import { Clock3, MessageCircle, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChatFeedbackDialog } from '@/components/landing/chat-feedback-dialog';
import { CookieSettingsDialog, useCookieSettings } from '@/components/landing/cookie-settings-dialog';
import { LandingChat } from '@/components/landing/landing-chat';
import { type NagSelection, selectNagScreen } from '@/components/landing/nag-selection';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

type Offer = {
    title: string;
    description: string;
    badge?: string;
    acceptLabel?: string;
    declineLabel?: string;
} | null;

const NAG_SCREENS = [
    {
        badge: 'exclusive',
        title: 'moreTitle',
        description: 'moreBody',
        acceptLabel: 'moreAccept',
        declineLabel: 'moreDecline',
    },
    {
        badge: 'limited',
        title: 'todayTitle',
        description: 'todayBody',
        acceptLabel: 'todayAccept',
        declineLabel: 'todayDecline',
    },
    {
        badge: 'productivity',
        title: 'speedTitle',
        description: 'speedBody',
        acceptLabel: 'speedAccept',
        declineLabel: 'speedDecline',
    },
    {
        badge: 'miss',
        title: 'missTitle',
        description: 'missBody',
        acceptLabel: 'missAccept',
        declineLabel: 'missDecline',
    },
    {
        badge: 'security',
        title: 'securityTitle',
        description: 'securityBody',
        acceptLabel: 'securityAccept',
        declineLabel: 'securityDecline',
    },
    {
        badge: 'ai',
        title: 'aiTitle',
        description: 'aiBody',
        acceptLabel: 'aiAccept',
        declineLabel: 'aiDecline',
    },
    {
        badge: 'community',
        title: 'communityTitle',
        description: 'communityBody',
        acceptLabel: 'communityAccept',
        declineLabel: 'communityDecline',
    },
    {
        badge: 'sustainability',
        title: 'planetTitle',
        description: 'planetBody',
        acceptLabel: 'planetAccept',
        declineLabel: 'planetDecline',
    },
    {
        badge: 'personal',
        title: 'personalTitle',
        description: 'personalBody',
        acceptLabel: 'personalAccept',
        declineLabel: 'personalDecline',
    },
    {
        badge: 'success',
        title: 'successTitle',
        description: 'successBody',
        acceptLabel: 'successAccept',
        declineLabel: 'successDecline',
    },
    {
        badge: 'newFeature',
        title: 'interruptTitle',
        description: 'interruptBody',
        acceptLabel: 'interruptAccept',
        declineLabel: 'interruptDecline',
    },
    {
        badge: 'earlyAccess',
        title: 'maxTitle',
        description: 'maxBody',
        acceptLabel: 'maxAccept',
        declineLabel: 'maxDecline',
    },
    {
        badge: 'transparency',
        title: 'pricingTitle',
        description: 'pricingBody',
        acceptLabel: 'pricingAccept',
        declineLabel: 'pricingDecline',
    },
    {
        badge: 'special',
        title: 'saveTitle',
        description: 'saveBody',
        acceptLabel: 'saveAccept',
        declineLabel: 'saveDecline',
    },
] as const;

type Props = {
    enabled: boolean;
    cookieVisible: boolean;
    countdown: string;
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
    countdown,
    onCookieClose,
    chatOpen,
    onChatToggle,
    offer,
    onOfferClose,
    onOffer,
}: Props) {
    const { t } = useTranslation('landing');

    const [nag, setNag] = useState<NagSelection | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [chatFeedbackOpen, setChatFeedbackOpen] = useState(false);
    const cookieSettings = useCookieSettings();
    const previousNag = useRef<NagSelection | null>(null);
    const cookieCloseTimeout = useRef<number | null>(null);
    const nagOffer = nag?.kind === 'offer' ? NAG_SCREENS[nag.index] : null;
    const activeOffer =
        offer ??
        (nagOffer && {
            title: t(nagOffer.title),
            description: t(nagOffer.description),
            badge: t(nagOffer.badge),
            acceptLabel: t(nagOffer.acceptLabel),
            declineLabel: t(nagOffer.declineLabel),
        });

    useEffect(
        () => () => {
            if (cookieCloseTimeout.current !== null) window.clearTimeout(cookieCloseTimeout.current);
        },
        [],
    );

    useEffect(() => {
        if (!enabled || offer || nag || settingsOpen || chatFeedbackOpen) return;

        const timer = window.setTimeout(() => {
            const next = selectNagScreen(NAG_SCREENS.length, previousNag.current);
            previousNag.current = next;
            setNag(next);
        }, 30_000);

        return () => window.clearTimeout(timer);
    }, [enabled, offer, nag, settingsOpen, chatFeedbackOpen]);

    useEffect(() => {
        if (!enabled) {
            setNag(null);
            setSettingsOpen(false);
            setChatFeedbackOpen(false);
            previousNag.current = null;
        }
    }, [enabled]);

    function closeActiveOffer() {
        setNag(null);
        onOfferClose();
    }

    function acceptAllCookies() {
        cookieSettings.acceptAll();
        setSettingsOpen(false);
        onCookieClose();
    }

    function acceptAllCookiesFromSettings() {
        if (cookieCloseTimeout.current !== null) return;

        cookieSettings.acceptAll();
        cookieCloseTimeout.current = window.setTimeout(() => {
            cookieCloseTimeout.current = null;
            setSettingsOpen(false);
            onCookieClose();
        }, 300);
    }

    return (
        <>
            {enabled && cookieVisible && (
                <aside
                    aria-label={t('cookieNotice')}
                    className="fixed right-4 bottom-4 left-4 z-40 w-auto max-w-[390px] rounded-xl border border-[#e9e3f0] bg-white p-5 text-[#292038] shadow-[0_16px_50px_rgba(47,30,73,0.2)] sm:right-auto sm:bottom-5 sm:left-5"
                >
                    <button
                        type="button"
                        aria-label={t('closeNotice')}
                        onClick={onCookieClose}
                        className="absolute top-3 right-3 rounded p-1 text-[#a399ac] hover:bg-[#f5f2f9]"
                    >
                        <X className="size-4" />
                    </button>
                    <div className="mb-2 flex size-9 items-center justify-center rounded-full bg-[#f2ebff] text-lg">
                        🍪
                    </div>
                    <h2 className="text-sm font-bold">{t('privacy')}</h2>
                    <p className="mt-2 text-xs leading-5 text-[#82778c]">{t('privacyHint')}</p>
                    <div className="mt-4 grid gap-2">
                        <button
                            type="button"
                            onClick={acceptAllCookies}
                            className="rounded-md bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1]"
                        >
                            {t('acceptAll')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setNag(null);
                                setSettingsOpen(true);
                            }}
                            className="rounded-md border border-[#e7e1ef] px-3 py-2.5 text-xs font-medium text-[#8d8297] hover:bg-[#f8f6fb]"
                        >
                            {t('manage')}
                        </button>
                    </div>
                </aside>
            )}
            {enabled && (
                <div className="fixed right-5 bottom-5 z-30">
                    <button
                        type="button"
                        aria-expanded={chatOpen}
                        onClick={() => {
                            if (chatOpen) setChatFeedbackOpen(true);
                            onChatToggle();
                        }}
                        className="flex items-center gap-2 rounded-full bg-[#2b2040] px-4 py-3 text-xs font-semibold text-white shadow-xl hover:bg-[#403052]"
                    >
                        <MessageCircle className="size-4" /> {t('ask')} <Sparkles className="size-3 text-violet-300" />
                    </button>
                    <LandingChat open={chatOpen} />
                </div>
            )}
            <ChatFeedbackDialog
                open={enabled && chatFeedbackOpen}
                onOpenChange={setChatFeedbackOpen}
                onUpgrade={() => {
                    setChatFeedbackOpen(false);
                    onOffer(t('ultra'));
                }}
            />
            {enabled && nag?.kind === 'countdown' && !offer && !settingsOpen && (
                <aside
                    aria-label={t('fakeOffer')}
                    className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e5d8ff] bg-[#2b2040] px-5 py-4 text-white shadow-[0_-12px_40px_rgba(47,30,73,0.2)] motion-safe:animate-landing-slide-in"
                >
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-3 pr-7 sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-violet-200">
                                <Clock3 className="size-5" />
                            </span>
                            <div>
                                <p className="text-sm font-bold">{t('expiry')}</p>
                                <p className="text-xs text-violet-200">{t('tomorrow')}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <span className="font-mono text-xl font-bold tabular-nums text-violet-100">
                                <span className="sr-only">{t('remaining')} </span>
                                {countdown}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                className="bg-[#7046e8] text-white hover:bg-[#5e35d1]"
                                onClick={() => {
                                    setNag(null);
                                    onOffer(t('yourOffer'));
                                }}
                            >
                                {t('claim')}
                            </Button>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label={t('closeOffer')}
                        onClick={() => setNag(null)}
                        className="absolute top-3 right-3 rounded p-1 text-violet-200 hover:bg-white/10"
                    >
                        <X className="size-4" />
                    </button>
                </aside>
            )}
            <CookieSettingsDialog
                open={enabled && settingsOpen}
                onOpenChange={setSettingsOpen}
                onAcceptAll={acceptAllCookiesFromSettings}
                settings={cookieSettings}
            />
            <Dialog
                open={enabled && activeOffer !== null && !settingsOpen}
                onOpenChange={(open) => {
                    if (!open) closeActiveOffer();
                }}
            >
                <DialogContent className="border-[#e8e1f1] bg-white text-[#292038] sm:max-w-md">
                    <DialogHeader>
                        <span className="mb-2 w-fit rounded-full bg-[#f0eaff] px-3 py-1 text-[10px] font-bold tracking-wider text-[#7046e8]">
                            {activeOffer?.badge ?? t('exclusive')}
                        </span>

                        <DialogTitle className="font-serif text-3xl">{activeOffer?.title}</DialogTitle>

                        <DialogDescription className="leading-6 text-[#81758d]">
                            {activeOffer?.description}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="mt-2 grid gap-2">
                        <DialogClose render={<Button className="bg-[#7046e8] text-white hover:bg-[#5e35d1]" />}>
                            <Sparkles className="mr-2 size-4" />
                            {activeOffer?.acceptLabel ?? t('upgrade')}
                        </DialogClose>

                        <DialogClose
                            render={<Button variant="ghost" className="whitespace-normal text-[10px] text-[#a59aaa]" />}
                        >
                            {activeOffer?.declineLabel ?? t('later')}
                        </DialogClose>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
