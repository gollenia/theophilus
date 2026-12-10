import { Clock3, MessageCircle, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CookieSettingsDialog, useCookieSettings } from '@/components/landing/cookie-settings-dialog';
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

const NAG_SCREENS: NonNullable<Offer>[] = [
    {
        badge: 'EXCLUSIVE OFFER',
        title: 'Du verdienst mehr.',
        description:
            'Wir haben festgestellt, dass du Theophilus noch immer kostenlos verwendest. Das hat uns nachdenklich gemacht.',
        acceptLabel: 'Endlich upgraden',
        declineLabel: 'Ich bin mir selbst nichts wert',
    },
    {
        badge: 'LIMITED TIME OFFER',
        title: 'Nur noch heute!',
        description: 'Dieses einmalige Angebot endet heute um Mitternacht und beginnt erst morgen wieder.',
        acceptLabel: 'Chance meines Lebens nutzen',
        declineLabel: 'Chance meines Lebens verpassen',
    },
    {
        badge: 'PRODUCTIVITY ALERT',
        title: 'Du arbeitest zu langsam.',
        description:
            'Mit Theophilus AI Ultra könntest du bis zu 847 % produktiver sein. Unsere KI hat diese Zahl selbst berechnet.',
        acceptLabel: 'Produktiv werden',
        declineLabel: 'Weiter Zeit verschwenden',
    },
    {
        badge: 'WE MISS YOU',
        title: 'Alles in Ordnung?',
        description: 'Du hast seit über 30 Sekunden kein Upgrade durchgeführt. Wir machen uns Sorgen.',
        acceptLabel: 'Keine sorge, ich buche jetzt',
        declineLabel: 'Lasst mich in Ruhe',
    },
    {
        badge: 'IMPORTANT SECURITY UPDATE',
        title: 'Deine Daten sind sicher.',
        description:
            'Mit Theophilus Premium Plus wären sie allerdings noch sicherer. Möchtest du dieses Risiko wirklich eingehen?',
        acceptLabel: 'Meine Daten sind mir wichtig',
        declineLabel: 'Risiko eingehen',
    },
    {
        badge: 'ARTIFICIAL INTELLIGENCE',
        title: 'Jetzt mit noch mehr KI!',
        description: 'Unsere neue KI entscheidet für dich, welche unserer KI-Funktionen du mit KI verwenden solltest.',
        acceptLabel: 'Intelligenz abonnieren',
        declineLabel: 'Selber denken',
    },
    {
        badge: 'COMMUNITY INSIGHT',
        title: 'Andere sind schon weiter.',
        description: '97 % unserer zahlenden Kunden haben sich für ein kostenpflichtiges Abonnement entschieden.',
        acceptLabel: 'Dazugehören',
        declineLabel: 'Außenseiter bleiben',
    },
    {
        badge: 'SUSTAINABILITY',
        title: 'Rette den Planeten.',
        description:
            'Mit unserem digitalen Premium-Abonnement betreiben wir deine Instanz mit Ökostrom statt mit Braunkohle.',
        acceptLabel: 'Die Erde retten',
        declineLabel: 'Umwelt ist mir egal',
    },
    {
        badge: 'PERSONALIZED EXPERIENCE',
        title: 'Wir kennen dich.',
        description:
            'Basierend auf deinen bisherigen 14 abgelehnten Angeboten haben wir ein weiteres Angebot für dich ausgewählt.',
        acceptLabel: 'Wie aufmerksam!',
        declineLabel: 'Zum 15. Mal ablehnen',
    },
    {
        badge: 'CUSTOMER SUCCESS',
        title: 'Deine Meinung zählt!',
        description:
            'Wie wahrscheinlich ist es, dass du Theophilus Premium kaufen würdest, wenn wir dich noch öfter danach fragen?',
        acceptLabel: 'Sehr wahrscheinlich',
        declineLabel: 'Später erneut fragen',
    },
    {
        badge: 'NEW FEATURE',
        title: 'Weniger Unterbrechungen.',
        description: 'Mit Theophilus Premium kannst du störende Upgrade-Hinweise um bis zu 40 % reduzieren.',
        acceptLabel: 'Endlich Ruhe',
        declineLabel: 'Weitere Angebote genießen',
    },
    {
        badge: 'EXCLUSIVE EARLY ACCESS',
        title: 'Theophilus Ultra Max Pro',
        description: 'Alles, was du bereits hast. Jetzt mit einem goldenen Symbol neben deinem Profilbild.',
        acceptLabel: 'Goldenes Symbol freischalten',
        declineLabel: 'Bedeutungslos bleiben',
    },
    {
        badge: 'TRANSPARENCY UPDATE',
        title: 'Wir haben unsere Preise vereinfacht.',
        description:
            'Statt bisher vier Abonnements bieten wir nun elf übersichtliche Tarife mit jeweils drei Zusatzpaketen.',
        acceptLabel: 'Einfachheit entdecken',
        declineLabel: 'Kompliziert bleiben',
    },
    {
        badge: 'SPECIAL OFFER FOR YOU',
        title: 'Du hast 0 € gespart!',
        description:
            'Mit einem Jahresabonnement könntest du gegenüber einem monatlichen Abonnement Geld sparen, das du bisher gar nicht ausgegeben hast.',
        acceptLabel: 'Jetzt Geld sparen',
        declineLabel: 'Weiter nichts bezahlen',
    },
];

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
    const [nag, setNag] = useState<NagSelection | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const cookieSettings = useCookieSettings();
    const previousNag = useRef<NagSelection | null>(null);
    const cookieCloseTimeout = useRef<number | null>(null);
    const nagOffer = nag?.kind === 'offer' ? NAG_SCREENS[nag.index] : null;
    const activeOffer = offer ?? nagOffer;

    useEffect(
        () => () => {
            if (cookieCloseTimeout.current !== null) window.clearTimeout(cookieCloseTimeout.current);
        },
        [],
    );

    useEffect(() => {
        if (!enabled || offer || nag || settingsOpen) return;

        const timer = window.setTimeout(() => {
            const next = selectNagScreen(NAG_SCREENS.length, previousNag.current);
            previousNag.current = next;
            setNag(next);
        }, 30_000);

        return () => window.clearTimeout(timer);
    }, [enabled, offer, nag, settingsOpen]);

    useEffect(() => {
        if (!enabled) {
            setNag(null);
            setSettingsOpen(false);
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
                    <h2 className="text-sm font-bold">Deine Privatspäre ist uns wichtig.</h2>
                    <p className="mt-2 text-xs leading-5 text-[#82778c]">
                        Wir haben ein ehrliches Interesse an deinen privaten Daten und würden sie Daten gerne mit
                        unseren sorgältig ausgesuchten Partnern teilen.
                    </p>
                    <div className="mt-4 grid gap-2">
                        <button
                            type="button"
                            onClick={acceptAllCookies}
                            className="rounded-md bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1]"
                        >
                            Alle akzeptieren
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setNag(null);
                                setSettingsOpen(true);
                            }}
                            className="rounded-md border border-[#e7e1ef] px-3 py-2.5 text-xs font-medium text-[#8d8297] hover:bg-[#f8f6fb]"
                        >
                            Einstellungen verwalten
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
            {enabled && nag?.kind === 'countdown' && !offer && !settingsOpen && (
                <aside
                    aria-label="Fiktives Sonderangebot"
                    className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e5d8ff] bg-[#2b2040] px-5 py-4 text-white shadow-[0_-12px_40px_rgba(47,30,73,0.2)] motion-safe:animate-landing-slide-in"
                >
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-3 pr-7 sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-violet-200">
                                <Clock3 className="size-5" />
                            </span>
                            <div>
                                <p className="text-sm font-bold">Dein Sonderangebot läuft bald ab!</p>
                                <p className="text-xs text-violet-200">Keine Sorge: Morgen gibt es sicher ein neues.</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <span className="font-mono text-xl font-bold tabular-nums text-violet-100">
                                <span className="sr-only">Verbleibende Zeit: </span>
                                {countdown}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                className="bg-[#7046e8] text-white hover:bg-[#5e35d1]"
                                onClick={() => {
                                    setNag(null);
                                    onOffer('Dein Sonderangebot');
                                }}
                            >
                                Angebot sichern
                            </Button>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Sonderangebot schließen"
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
                            {activeOffer?.badge ?? 'EXCLUSIVE OFFER'}
                        </span>

                        <DialogTitle className="font-serif text-3xl">{activeOffer?.title}</DialogTitle>

                        <DialogDescription className="leading-6 text-[#81758d]">
                            {activeOffer?.description}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="mt-2 grid gap-2">
                        <DialogClose render={<Button className="bg-[#7046e8] text-white hover:bg-[#5e35d1]" />}>
                            <Sparkles className="mr-2 size-4" />
                            {activeOffer?.acceptLabel ?? 'Jetzt upgraden'}
                        </DialogClose>

                        <DialogClose
                            render={<Button variant="ghost" className="whitespace-normal text-[10px] text-[#a59aaa]" />}
                        >
                            {activeOffer?.declineLabel ?? 'Vielleicht später'}
                        </DialogClose>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
