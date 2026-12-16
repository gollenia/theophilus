import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LandingMockup } from '@/components/landing/landing-mockup';
import { LandingOverlays } from '@/components/landing/landing-overlays';
import { LandingSections } from '@/components/landing/landing-sections';
import landingLogo from '../../../landing/theophilus-logo.png';

export function LandingPage({ appUrl }: { appUrl: string }) {
    const [enabled, setEnabled] = useState(true);
    const [cookieVisible, setCookieVisible] = useState(true);
    const [chatOpen, setChatOpen] = useState(false);
    const [seconds, setSeconds] = useState(299);
    const [offer, setOffer] = useState<{ title: string; description: string } | null>(null);
    useEffect(() => {
        if (!enabled) return;

        const timer = window.setInterval(() => setSeconds((value) => (value > 0 ? value - 1 : 299)), 1000);

        return () => window.clearInterval(timer);
    }, [enabled]);
    const countdown = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    function openOffer(title: string) {
        if (!enabled) {
            window.location.assign(appUrl);
            return;
        }
        setOffer({
            title,
            description: 'Herzlichen Glückwunsch! Du hast ein rein fiktives Angebot ausgewählt.',
        });
    }
    function toggle() {
        setEnabled((current) => !current);
        setOffer(null);
        setChatOpen(false);
    }
    return (
        <div className="min-h-screen bg-[#fbfaff] font-sans text-[#241c33]">
            <header className="sticky top-0 z-30 border-b border-[#ebe6f2] bg-white/90 backdrop-blur-xl">
                <nav
                    aria-label="Hauptnavigation"
                    className="mx-auto flex min-h-18 max-w-6xl items-center gap-3 px-5 sm:gap-8 sm:px-6"
                >
                    <a
                        href="#top"
                        className="mr-auto flex min-w-0 items-center gap-2 text-xl font-extrabold tracking-[-0.06em] text-[#241c33]"
                    >
                        <img src={landingLogo} alt="" className="size-10 shrink-0 object-contain" />
                        <span>
                            theophilus<span className="text-[#7046e8]"> AI™</span>
                        </span>
                        <span className="ml-2 hidden rounded-full bg-[#f0eaff] px-2 py-1 text-[9px] font-bold tracking-wider text-[#7046e8] sm:inline">
                            SATIRE
                        </span>
                    </a>
                    <a
                        href="#features"
                        className="hidden text-sm font-medium text-[#746b7e] hover:text-[#7046e8] md:block"
                    >
                        Solutions
                    </a>
                    <a
                        href="#pricing"
                        className="hidden text-sm font-medium text-[#746b7e] hover:text-[#7046e8] md:block"
                    >
                        Pricing
                    </a>
                    <a
                        href="#testimonials"
                        className="hidden text-sm font-medium text-[#746b7e] hover:text-[#7046e8] md:block"
                    >
                        Kundenstimmen
                    </a>
                    <button
                        type="button"
                        aria-pressed={enabled}
                        aria-label="Enshittification umschalten"
                        onClick={toggle}
                        className="flex items-center gap-2 rounded-full border border-[#e7e0f0] bg-[#fbfaff] px-3 py-2 text-[10px] font-semibold text-[#665a76] sm:text-xs"
                    >
                        <span className={`size-2 rounded-full ${enabled ? 'bg-[#8c62ff]' : 'bg-neutral-400'}`} />
                        <span className="hidden sm:inline">Enshittification:</span> {enabled ? 'ON' : 'OFF'}
                    </button>
                    <a
                        href={appUrl}
                        className="rounded-lg bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1] sm:px-4 sm:text-sm"
                    >
                        Zur App <span aria-hidden="true">↗</span>
                    </a>
                </nav>
            </header>
            {enabled && (
                <div className="bg-[#eee9ff] px-5 py-2.5 text-center text-xs text-[#6247a6]">
                    <Sparkles className="mr-1 inline size-3.5" /> Introducing Theophilus Intelligence Ultra 2.0 — jetzt
                    mit 40 % mehr Intelligence pro Intelligence.
                </div>
            )}
            <main id="top">
                <section className="relative overflow-hidden px-6 pt-20 pb-24 text-center sm:pt-28 sm:pb-32">
                    <div className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[520px] w-[1000px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(230,220,255,0.6),transparent_68%)]" />
                    <div className="mx-auto max-w-6xl">
                        <img src={landingLogo} alt="" className="mx-auto mb-6 size-36 object-contain sm:size-44" />
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#e6def7] bg-white px-3.5 py-2 text-[11px] font-semibold tracking-wide text-[#7046e8] shadow-sm">
                            <Sparkles className="size-3.5" /> THE AI-NATIVE KNOWLEDGE EXPERIENCE PLATFORM
                        </div>
                        <h1 className="mx-auto mt-7 max-w-4xl font-serif text-[clamp(3.2rem,7.5vw,6.6rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-[#20182e]">
                            Dein Wissen.
                            <br />
                            <span className="text-[#7046e8]">Unser Geschäftsmodell.</span>
                        </h1>
                        <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-[#81758d] sm:text-lg">
                            Entfalte dein volles Potenzial mit der weltweit ersten human-centric, cloud-first,
                            subscription-driven Knowledge Experience Platform.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => openOffer('Deine kostenlose Testphase')}
                                className="inline-flex items-center gap-2 rounded-lg bg-[#7046e8] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-200 hover:bg-[#5e35d1]"
                            >
                                Kostenlose Testversion <ArrowRight className="size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => openOffer('Demo für deine Demo')}
                                className="rounded-lg border border-[#e8e2ef] bg-white px-5 py-3.5 text-sm font-semibold text-[#44394e] hover:bg-[#f8f6fc]"
                            >
                                Demo buchen
                            </button>
                        </div>
                        <p className="mt-4 text-xs text-[#aaa0b2]">
                            <Check className="mr-1 inline size-3" /> Keine Kreditkarte erforderlich. Außer bei der
                            Registrierung.
                        </p>
                        <LandingMockup enabled={enabled} onOffer={openOffer} />
                        <p className="mt-20 text-[10px] font-semibold tracking-[0.22em] text-[#b3a9bc]">
                            TRUSTED BY INDUSTRY LEADERS
                        </p>
                        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-12 gap-y-4 text-xl font-extrabold tracking-tight text-[#b2a7bc]">
                            <span>Dr Mabuse Kliniken</span>
                            <span>Bel Sebub AG</span>
                            <span>HAL9000</span>
                            <span>Thanos™</span>
                        </div>
                        <p className="mt-4 text-xs text-[#b0a7b9]">
                            * Zustimmung ausstehend. Keine tatsächlichen Partnerschaften.
                        </p>
                    </div>
                </section>
                <LandingSections enabled={enabled} countdown={countdown} onOffer={openOffer} appUrl={appUrl} />
            </main>
            <footer className="border-t border-[#eeeaf4] bg-white px-6 py-10">
                <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <a href="#top" className="flex items-center gap-2 font-bold tracking-tight text-[#292038]">
                        <img src={landingLogo} alt="" className="size-9 shrink-0 object-contain" />
                        <span>
                            theophilus<span className="text-[#7046e8]"> AI™</span>
                        </span>
                    </a>
                    <p className="max-w-xl text-xs leading-5 text-[#9a8fa6]">
                        Eine SaaS-Satire. Die Angebote, Preise und Hinweise auf dieser Seite sind frei erfunden. ©
                        Theophilus.
                    </p>
                </div>
            </footer>
            <LandingOverlays
                enabled={enabled}
                cookieVisible={cookieVisible}
                countdown={countdown}
                onCookieClose={() => setCookieVisible(false)}
                chatOpen={chatOpen}
                onChatToggle={() => setChatOpen((value) => !value)}
                offer={offer}
                onOfferClose={() => setOffer(null)}
                onOffer={openOffer}
            />
        </div>
    );
}
