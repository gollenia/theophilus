import { BadgeCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const testimonials = [
    {
        quote: 'quoteLimit',
        initials: 'MB',
        name: 'Markus B.',
        role: 'consultant',
        verified: true,
    },
    {
        quote: 'quotePay',
        initials: 'AP',
        name: 'Andreas P.',
        role: 'knowledgeWorker',
        verified: true,
    },
    {
        quote: 'quoteTrust',
        initials: 'MR',
        name: 'Michael R.',
        role: 'adopter',
        verified: true,
    },
    {
        quote: 'quoteChange',
        initials: 'DF',
        name: 'Daniel F.',
        role: 'retired',
        verified: true,
    },
    {
        quote: 'quoteSermon',
        initials: 'JL',
        name: 'Johannes L.',
        role: 'pastor',
        verified: true,
    },
    {
        quote: 'quoteBusiness',
        initials: 'RH',
        name: 'Robert H.',
        role: 'investor',
        verified: false,
    },
] as const;

export function TestimonialsSection() {
    const { t } = useTranslation('landing');

    return (
        <section id="testimonials" className="scroll-mt-24 bg-[#fbfaff] px-6 py-24 sm:py-32">
            <div className="mx-auto max-w-6xl">
                <div className="max-w-2xl">
                    <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">
                        {t('testimonials')}
                    </span>
                    <h2 className="mt-4 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                        {t('words')}
                    </h2>
                </div>
                <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {testimonials.map(({ quote, initials, name, role, verified }) => (
                        <figure key={name} className="flex flex-col rounded-2xl border border-[#eeeaf4] bg-white p-7">
                            <blockquote className="flex-1 text-sm leading-7 text-[#44394e]">
                                {t('quoted', { quote: t(quote) })}
                            </blockquote>
                            <figcaption className="mt-8 flex items-start gap-3">
                                <span
                                    aria-hidden="true"
                                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eee9ff] text-xs font-bold text-[#7046e8]"
                                >
                                    {initials}
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-[#292038]">{name}</span>
                                    <span className="mt-0.5 block text-xs leading-5 text-[#81758d]">{t(role)}</span>
                                    {verified && (
                                        <span className="mt-2 flex items-center gap-1 text-xs text-[#8b7b9f]">
                                            <BadgeCheck aria-hidden="true" className="size-3.5 text-[#7046e8]" />
                                            {t('verified')}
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
