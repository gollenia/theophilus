import { BadgeCheck } from 'lucide-react';

const testimonials = [
    {
        quote: 'Seit ich Theophilus verwende, verbringe ich deutlich weniger Zeit mit meinen Notizen. Hauptsächlich, weil ich mein Schreiblimit erreicht habe.',
        initials: 'MB',
        name: 'Markus B.',
        role: 'Senior Productivity Consultant',
        verified: true,
    },
    {
        quote: 'Endlich eine Software, die mitdenkt. Mittlerweile muss ich nur noch bezahlen.',
        initials: 'AP',
        name: 'Andreas P.',
        role: 'Independent Knowledge Worker',
        verified: true,
    },
    {
        quote: 'Ich war zunächst skeptisch. Aber nach dem 38. Upgrade-Hinweis hatte ich das Gefühl, dass Theophilus wirklich an mich glaubt.',
        initials: 'MR',
        name: 'Michael R.',
        role: 'Early Adopter & ehemaliger Free-Nutzer',
        verified: true,
    },
    {
        quote: 'Besonders begeistert mich die kontinuierliche Weiterentwicklung. Keine meiner Arbeitsroutinen ist älter als drei Wochen.',
        initials: 'DF',
        name: 'Daniel F.',
        role: 'Chief Innovation Officer',
        verified: true,
    },
    {
        quote: 'Meine Predigtreihe über die bedingungslose Gnade Gottes konnte ich dank des Premium-Abonnements endlich fertigstellen.',
        initials: 'JL',
        name: 'Johannes L.',
        role: 'Pastor & Theologe',
        verified: true,
    },
    {
        quote: 'Ich habe die Software selbst noch nie benutzt, bin aber vom Geschäftsmodell restlos begeistert.',
        initials: 'RH',
        name: 'Robert H.',
        role: 'Investor, kein Anwender',
        verified: false,
    },
] as const;

export function TestimonialsSection() {
    return (
        <section id="testimonials" className="scroll-mt-24 bg-[#fbfaff] px-6 py-24 sm:py-32">
            <div className="mx-auto max-w-6xl">
                <div className="max-w-2xl">
                    <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">Kundenstimmen</span>
                    <h2 className="mt-4 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                        Worte, die für sich sprechen.
                    </h2>
                </div>
                <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {testimonials.map(({ quote, initials, name, role, verified }) => (
                        <figure key={name} className="flex flex-col rounded-2xl border border-[#eeeaf4] bg-white p-7">
                            <blockquote className="flex-1 text-sm leading-7 text-[#44394e]">„{quote}“</blockquote>
                            <figcaption className="mt-8 flex items-start gap-3">
                                <span
                                    aria-hidden="true"
                                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eee9ff] text-xs font-bold text-[#7046e8]"
                                >
                                    {initials}
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-[#292038]">{name}</span>
                                    <span className="mt-0.5 block text-xs leading-5 text-[#81758d]">{role}</span>
                                    {verified && (
                                        <span className="mt-2 flex items-center gap-1 text-xs text-[#8b7b9f]">
                                            <BadgeCheck aria-hidden="true" className="size-3.5 text-[#7046e8]" />
                                            Verifizierter Abonnent
                                        </span>
                                    )}
                                </span>
                            </figcaption>
                        </figure>
                    ))}
                </div>
            </div>
        </section>
    );
}
