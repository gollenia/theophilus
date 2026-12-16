import {
    ArrowRight,
    Check,
    CreditCard,
    Database,
    PackageMinus,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    TreeDeciduous,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { TestimonialsSection } from '@/components/landing/testimonials-section';
import { Switch } from '@/components/ui/switch';

type Props = { enabled: boolean; countdown: string; onOffer: (title: string) => void; appUrl: string };
const features = [
    {
        icon: RefreshCw,
        title: 'Continuous Innovation',
        text: 'Regelmäßige Designänderungen sorgen dafür, dass du vertraute Funktionen immer wieder neu entdecken darfst.',
    },
    {
        icon: CreditCard,
        title: 'Frictionless Billing',
        text: 'Abonnieren mit einem Klick. Kündigen in einem persönlichen Gespräch mit einem unserer geschulten Kundenbindungsberater.',
    },
    {
        icon: ShieldCheck,
        title: 'Premium Security',
        text: 'Deine Sicherheit liegt uns am Herzen. Deshalb bieten wir besonders sicherheitsbewussten Kunden die Möglichkeit, Sicherheitsfunktionen separat zu abonnieren.',
    },
    {
        icon: Users,
        title: 'Community-driven Development',
        text: 'Wir hören auf unsere Community. Besonders häufig gewünschte Funktionen erhalten bei der Entwicklung neuer kostenpflichtiger Zusatzpakete höchste Priorität.',
    },
    {
        icon: PackageMinus,
        title: 'Progressive Simplification',
        text: 'Mit jedem Update entfernen wir vertraute Funktionen, um dir ein noch intuitiveres und gleichzeitig teureres Nutzererlebnis zu ermöglichen.',
    },
    {
        icon: Database,
        title: 'Your Data, Our Future',
        text: 'Deine persönlichen Notizen helfen uns, die nächste Generation künstlicher Intelligenz zu trainieren. Diese stellen wir dir anschließend gerne kostenpflichtig zur Verfügung.',
    },
];
const plans = [
    {
        name: 'Free',
        price: '0',
        yearlyMonthlyPrice: 5,
        description: 'Für den ersten Absatz.',
        features: [
            { text: '3 Absätze pro Monat', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Serverbetrieb mit Braunkohle', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: '1 Workspace', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Unbegrenzte Upgrade-Hinweise', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Lesen (mit Werbung)', icon: Check, iconColor: 'text-[#7046e8]' },
        ],
        action: 'Get started',
    },
    {
        name: 'Pro',
        price: '39',
        yearlyMonthlyPrice: 49,
        description: 'Für ernsthafte Produktivität.',
        features: [
            { text: '10 Absätze pro Monat', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Serverbetrieb mit Atomstrom', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Dunkelmodus', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Leerzeichen inklusive', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Satzzeichen inklusive', icon: Check, iconColor: 'text-[#7046e8]' },
        ],
        action: 'Unlock productivity',
        featured: true,
    },
    {
        name: 'Ultra Enterprise',
        price: '199',
        yearlyMonthlyPrice: 249,
        description: 'Für maximale Synergie.',
        features: [
            { text: 'Unbegrenzte Absätze*', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Serverbetrieb mit grünem Strom', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Priorisierter Wartebildschirm', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Export nach Anfrage', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'Pflanze einen Baum', icon: TreeDeciduous, iconColor: 'text-[#33c04c]' },
        ],
        action: 'Contact sales',
    },
];
const faqs = [
    [
        'Kann ich jederzeit kündigen?',
        '<p>Eine Kündigung bedarf eines postialischen SchreibensSelbstverständlich kannst du dein Abonnement jederzeit unter Einhaltung der Kündigungsfrist von 18 Monaten zum Ende des laufenden Vertragsjahres kündigen. Kündigungen sind ausschließlich schriftlich per Post mit eigenhändiger Unterschrift einzureichen. Eine Kündigung per E-Mail ist aus Sicherheitsgründen nicht möglich.</p><p>Bei verspäteten, unvollständigen oder anderweitig ungültigen Kündigungen verlängert sich dein Abonnement komfortabel um ein weiteres Jahr.</p><p>Für die Bearbeitung deiner Kündigung erheben wir eine einmalige Kündigungsgebühr von 79,90 €. Diese wird zu deiner Sicherheit automatisch eingezogen, unabhängig davon, ob die Kündigung erfolgreich war.</p><p>So stellen wir sicher, dass dir auch während des Kündigungsvorgangs sämtliche Vorteile deines Abonnements erhalten bleiben.</p>',
    ],
    [
        'Wem gehören meine Daten?',
        '<p>Deine Daten gehören selbstverständlich dir. Dieser Grundsatz ist ein zentraler Bestandteil unserer Unternehmensphilosophie. Datenschutz hat für uns höchste Priorität. Deshalb orientieren wir uns nach Möglichkeit an europäischen Datenschutzstandards.</p><p>Um dir ein möglichst personalisiertes Nutzererlebnis zu ermöglichen, stellen wir deine Daten ausschließlich ausgewählten Partnern zur Verfügung. Die Auswahl unserer Partner erfolgt nach strengen wirtschaftlichen Kriterien.</p><p>Wir verpflichten unsere Partner vertraglich dazu, deine Daten ausschließlich für die Wirtschaftliche Potenzialentfaltung entlang der gesamten Kundenbeziehung zu verwenden und nur an sorgfältig ausgewählte Dritte weiterzugeben.</p><p>Du behältst jederzeit die volle Kontrolle darüber, welche Daten du uns zusätzlich zur Verfügung stellst.</p><p>Selbstverständlich respektieren wir auch deinen Wunsch nach Löschung deiner personenbezogenen Daten. Bereits verwertete Daten sind von diesem Vorgang aus technischen Gründen ausgenommen.</p><p>Denn deine Privatsphäre ist uns wichtig. Und wertvoll.</p>',
    ],
    [
        'Ist Theophilus wirklich kostenlos?',
        '<p>Uns ist wichtig, dass alle Menschen unabhängig von ihrem Einkommen Zugang zu effektiven Produktivitätswerkzeugen haben. Mit unserem Free-Tarif stehen dir uneingeschränkte Möglichkeiten* zur Verfügung.</p><p>Wir sind überzeugt, dass finanzielle Hürden niemanden davon abhalten sollten, seine Produktivität zu entfalten. Deshalb verzichten wir im Free-Tarif vollständig auf eine klassische Abonnementgebühr und erheben lediglich einen monatlichen Bereitstellungsbeitrag von 5 €. Mit deinem monatlichen Bereitstellungsbeitrag hilfst du uns, Theophilus auch in Zukunft kostenlos anzubieten.</p><p>Sollten deine Ansprüche wachsen, wächst Theophilus selbstverständlich mit dir. Unser intelligentes Upgrade-System erkennt deinen individuellen Bedarf und unterstützt dich proaktiv bei der Wahl eines höherwertigen Tarifs.</p><p>Die Entscheidung für ein Upgrade bleibt dabei jederzeit freiwillig, solange du dein bestehendes Nutzungskontingent nicht überschreitest.</p>',
    ],
    ['Kann ich Enshittification abschalten?', 'Ja, tatsächlich. Der Schalter oben deaktiviert die Belästigungen.'],
];
export function LandingSections({ enabled, countdown, onOffer, appUrl }: Props) {
    const [yearlyBilling, setYearlyBilling] = useState(false);

    return (
        <>
            <section id="features" className="scroll-mt-24 bg-white py-24 sm:py-32">
                <div className="mx-auto max-w-6xl px-6">
                    <div className="max-w-2xl">
                        <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">
                            The platform of tomorrow™
                        </span>
                        <h2 className="mt-4 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                            Alles was du brauchst.
                            <br />
                            <span className="text-[#a59ab5]">Und alles was du nie wolltest.</span>
                        </h2>
                        <p className="mt-5 text-lg text-[#81758d]">
                            Wir machen deine Produktivität zu unserer wiederkehrenden Einnahme.
                        </p>
                    </div>
                    <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map(({ icon: Icon, title, text }) => (
                            <article key={title} className="rounded-xl border border-[#eeeaf4] bg-[#fcfbfe] p-7">
                                <div className="mb-6 flex size-11 items-center justify-center rounded-xl bg-[#eee9ff] text-[#7046e8]">
                                    <Icon className="size-5" />
                                </div>
                                <h3 className="text-base font-semibold text-[#292038]">{title}</h3>
                                <p className="mt-3 text-sm leading-6 text-[#81758d]">{text}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>
            <section id="pricing" className="scroll-mt-24 bg-[#f8f6fc] py-24 sm:py-32">
                <div className="mx-auto max-w-6xl px-6">
                    <div className="text-center">
                        {enabled && (
                            <span className="inline-flex rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-medium text-violet-700">
                                ✦ Angebot endet in {countdown}
                            </span>
                        )}
                        <h2 className="mt-5 font-serif text-4xl font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                            Investiere in dich. Monatlich.
                        </h2>
                        <p className="mt-4 text-[#81758d]">
                            Ein Tarif für jede Phase deiner finanziellen Abhängigkeit.
                        </p>
                        {enabled && (
                            <label
                                htmlFor="yearly-billing"
                                className="mt-7 inline-flex cursor-pointer items-center gap-3 text-sm font-medium text-[#51445f]"
                            >
                                <Switch
                                    id="yearly-billing"
                                    checked={yearlyBilling}
                                    onCheckedChange={setYearlyBilling}
                                />
                                Jährliche Abrechnung
                            </label>
                        )}
                    </div>
                    <div className="mt-14 grid items-stretch gap-4 md:grid-cols-3">
                        {plans.map((plan) => (
                            <article
                                key={plan.name}
                                className={`relative flex flex-col rounded-2xl border p-7 ${plan.featured ? 'border-[#7046e8] bg-white shadow-[0_16px_50px_-20px_rgba(105,65,232,0.4)] ring-1 ring-[#7046e8]' : 'border-[#ebe6f1] bg-white'}`}
                            >
                                {plan.featured && (
                                    <span className="absolute top-0 right-5 -translate-y-1/2 rounded-full bg-[#7046e8] px-3 py-1 text-[10px] font-bold tracking-wider text-white">
                                        MOST PROFITABLE
                                    </span>
                                )}
                                <h3 className="text-lg font-semibold text-[#292038]">{plan.name}</h3>
                                <p className="mt-1 text-sm text-[#91859f]">{plan.description}</p>
                                <div className="mt-7">
                                    {enabled && yearlyBilling && (
                                        <p className="text-sm text-[#9b91a6] line-through">€{plan.price} / Monat</p>
                                    )}
                                    <p className="font-serif text-5xl font-semibold tracking-tight text-[#241c33]">
                                        €{enabled ? (yearlyBilling ? plan.yearlyMonthlyPrice : plan.price) : '0'}
                                        <span className="font-sans text-sm font-normal text-[#9b91a6]"> / Monat</span>
                                    </p>
                                    {enabled && yearlyBilling && (
                                        <p className="mt-1 text-xs text-[#9b91a6]">
                                            €{plan.yearlyMonthlyPrice * 13} jährlich abgerechnet
                                        </p>
                                    )}
                                </div>
                                <div className="my-7 h-px bg-[#eeeaf4]" />
                                <ul className="flex-1 space-y-4">
                                    {plan.features.map(({ text, icon: Icon, iconColor }) => (
                                        <li key={text} className="flex items-start gap-2.5 text-sm text-[#6e657d]">
                                            <Icon
                                                aria-hidden="true"
                                                className={`mt-0.5 size-4 shrink-0 ${iconColor}`}
                                            />
                                            {text}
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    onClick={() => onOffer(plan.name)}
                                    className={`mt-8 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${plan.featured ? 'bg-[#7046e8] text-white hover:bg-[#5e35d1]' : 'border border-[#e7e1ef] text-[#352c41] hover:bg-[#f8f5fc]'}`}
                                >
                                    {plan.action}
                                </button>
                            </article>
                        ))}
                    </div>
                    <p className="mt-6 text-center text-xs text-[#a49aac]">
                        * Unbegrenzt innerhalb der festgelegten Grenzen. Alle Preise und Angebote sind erfunden.
                    </p>
                </div>
            </section>
            <section className="bg-[#21172f] px-6 py-24 text-center text-white">
                <div className="mx-auto max-w-3xl">
                    <p className="tracking-[0.3em] text-[#b8a2ff]">★★★★★</p>
                    <blockquote className="mt-7 font-serif text-3xl leading-tight font-medium sm:text-5xl">
                        „Ich wollte eigentlich nur eine Notiz schreiben.“
                    </blockquote>
                    <p className="mt-7 text-sm text-[#c5b9d1]">Thomas · Gründer und unfreiwilliger Premiumkunde</p>
                    <p className="mt-2 text-xs text-[#8f819d]">PHPStan Level 7: 0 Fehler.</p>
                </div>
            </section>
            <TestimonialsSection />
            <section className="bg-white py-24 sm:py-32">
                <div className="mx-auto grid max-w-5xl gap-10 px-6 md:grid-cols-[1fr_1.2fr] md:gap-20">
                    <div>
                        <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">
                            Gut, dass du fragst
                        </span>
                        <h2 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-[#20182e]">
                            Frequently avoided questions.
                        </h2>
                    </div>
                    <div>
                        {faqs.map(([question, answer]) => (
                            <details key={question} className="group border-b border-[#eeeaf4] py-5 first:pt-0">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#2d2439]">
                                    {question}
                                    <span className="text-xl font-light text-[#a79bb5] group-open:rotate-45">+</span>
                                </summary>
                                <div className="space-y-3 pt-4 text-sm leading-6 text-[#81758d]">
                                    {answer
                                        .split(/<\/?p>/)
                                        .filter(Boolean)
                                        .map((paragraph) => (
                                            <p key={paragraph}>{paragraph}</p>
                                        ))}
                                </div>
                            </details>
                        ))}
                    </div>
                </div>
            </section>
            <section className="bg-[#f3efff] px-6 py-24 text-center">
                <div className="mx-auto max-w-2xl">
                    <Sparkles className="mx-auto size-6 text-[#7046e8]" />
                    <h2 className="mt-5 font-serif text-4xl font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                        Bereit, weniger selbst zu entscheiden?
                    </h2>
                    <p className="mt-5 text-[#81758d]">Oder du gehst einfach direkt zur echten App.</p>
                    <a
                        href={appUrl}
                        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[#7046e8] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#5e35d1]"
                    >
                        Nein. Bring mich zur echten App <ArrowRight className="size-4" />
                    </a>
                </div>
            </section>
        </>
    );
}
