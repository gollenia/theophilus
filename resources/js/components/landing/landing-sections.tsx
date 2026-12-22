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
import { useTranslation } from 'react-i18next';
import { TestimonialsSection } from '@/components/landing/testimonials-section';
import { Switch } from '@/components/ui/switch';

type Props = { enabled: boolean; countdown: string; onOffer: (title: string) => void; appUrl: string };
const features = [
    {
        icon: RefreshCw,
        title: 'innovation',
        text: 'innovationBody',
    },
    {
        icon: CreditCard,
        title: 'billing',
        text: 'billingBody',
    },
    {
        icon: ShieldCheck,
        title: 'premium',
        text: 'premiumBody',
    },
    {
        icon: Users,
        title: 'development',
        text: 'developmentBody',
    },
    {
        icon: PackageMinus,
        title: 'simplification',
        text: 'simplificationBody',
    },
    {
        icon: Database,
        title: 'future',
        text: 'futureBody',
    },
] as const;
const plans = [
    {
        name: 'free',
        featured: false,
        price: '0',
        yearlyMonthlyPrice: 5,
        description: 'freeHint',
        features: [
            { text: 'threeParagraphs', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'coal', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'oneWorkspace', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'prompts', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'ads', icon: Check, iconColor: 'text-[#7046e8]' },
        ],
        action: 'start',
    },
    {
        name: 'pro',
        price: '39',
        yearlyMonthlyPrice: 49,
        description: 'proHint',
        features: [
            { text: 'tenParagraphs', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'nuclear', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'dark', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'spaces', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'punctuation', icon: Check, iconColor: 'text-[#7046e8]' },
        ],
        action: 'unlock',
        featured: true,
    },
    {
        name: 'enterprise',
        featured: false,
        price: '199',
        yearlyMonthlyPrice: 249,
        description: 'enterpriseHint',
        features: [
            { text: 'unlimited', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'green', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'priority', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'export', icon: Check, iconColor: 'text-[#7046e8]' },
            { text: 'tree', icon: TreeDeciduous, iconColor: 'text-[#33c04c]' },
        ],
        action: 'sales',
    },
] as const;
const faqs = [
    ['cancelQuestion', 'cancelAnswer'],
    ['dataQuestion', 'dataAnswer'],
    ['freeQuestion', 'freeAnswer'],
    ['toggleQuestion', 'toggleAnswer'],
] as const;
export function LandingSections({ enabled, countdown, onOffer, appUrl }: Props) {
    const { t } = useTranslation('landing');

    const [yearlyBilling, setYearlyBilling] = useState(false);

    return (
        <>
            <section id="features" className="scroll-mt-24 bg-white py-24 sm:py-32">
                <div className="mx-auto max-w-6xl px-6">
                    <div className="max-w-2xl">
                        <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">
                            {t('platformTomorrow')}
                        </span>
                        <h2 className="mt-4 font-serif text-4xl leading-[1.08] font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                            {t('need')}
                            <br />
                            <span className="text-[#a59ab5]">{t('never')}</span>
                        </h2>
                        <p className="mt-5 text-lg text-[#81758d]">{t('recurring')}</p>
                    </div>
                    <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map(({ icon: Icon, title, text }) => (
                            <article key={title} className="rounded-xl border border-[#eeeaf4] bg-[#fcfbfe] p-7">
                                <div className="mb-6 flex size-11 items-center justify-center rounded-xl bg-[#eee9ff] text-[#7046e8]">
                                    <Icon className="size-5" />
                                </div>
                                <h3 className="text-base font-semibold text-[#292038]">{t(title)}</h3>
                                <p className="mt-3 text-sm leading-6 text-[#81758d]">{t(text)}</p>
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
                                {t('ends')} {countdown}
                            </span>
                        )}
                        <h2 className="mt-5 font-serif text-4xl font-semibold tracking-tight text-[#20182e] sm:text-5xl">
                            {t('invest')}
                        </h2>
                        <p className="mt-4 text-[#81758d]">{t('dependence')}</p>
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
                                {t('annual')}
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
                                        {t('profitable')}
                                    </span>
                                )}
                                <h3 className="text-lg font-semibold text-[#292038]">{t(plan.name)}</h3>
                                <p className="mt-1 text-sm text-[#91859f]">{t(plan.description)}</p>
                                <div className="mt-7">
                                    {enabled && yearlyBilling && (
                                        <p className="text-sm text-[#9b91a6] line-through">
                                            €{plan.price} {t('monthly')}
                                        </p>
                                    )}
                                    <p className="font-serif text-5xl font-semibold tracking-tight text-[#241c33]">
                                        €{enabled ? (yearlyBilling ? plan.yearlyMonthlyPrice : plan.price) : '0'}
                                        <span className="font-sans text-sm font-normal text-[#9b91a6]">
                                            {' '}
                                            {t('monthly')}
                                        </span>
                                    </p>
                                    {enabled && yearlyBilling && (
                                        <p className="mt-1 text-xs text-[#9b91a6]">
                                            €{plan.yearlyMonthlyPrice * 13} {t('billed')}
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
                                            {t(text)}
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    onClick={() => onOffer(t(plan.name))}
                                    className={`mt-8 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${plan.featured ? 'bg-[#7046e8] text-white hover:bg-[#5e35d1]' : 'border border-[#e7e1ef] text-[#352c41] hover:bg-[#f8f5fc]'}`}
                                >
                                    {t(plan.action)}
                                </button>
                            </article>
                        ))}
                    </div>
                    <p className="mt-6 text-center text-xs text-[#a49aac]">{t('limits')}</p>
                </div>
            </section>
            <section className="bg-[#21172f] px-6 py-24 text-center text-white">
                <div className="mx-auto max-w-3xl">
                    <p className="tracking-[0.3em] text-[#b8a2ff]">★★★★★</p>
                    <blockquote className="mt-7 font-serif text-3xl leading-tight font-medium sm:text-5xl">
                        {t('quote')}
                    </blockquote>
                    <p className="mt-7 text-sm text-[#c5b9d1]">{t('founder')}</p>
                    <p className="mt-2 text-xs text-[#8f819d]">{t('phpstan')}</p>
                </div>
            </section>
            <TestimonialsSection />
            <section className="bg-white py-24 sm:py-32">
                <div className="mx-auto grid max-w-5xl gap-10 px-6 md:grid-cols-[1fr_1.2fr] md:gap-20">
                    <div>
                        <span className="text-xs font-bold tracking-[0.17em] text-[#7046e8] uppercase">
                            {t('askHeading')}
                        </span>
                        <h2 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-[#20182e]">
                            {t('faq')}
                        </h2>
                    </div>
                    <div>
                        {faqs.map(([question, answer]) => (
                            <details key={question} className="group border-b border-[#eeeaf4] py-5 first:pt-0">
                                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#2d2439]">
                                    {t(question)}
                                    <span className="text-xl font-light text-[#a79bb5] group-open:rotate-45">+</span>
                                </summary>
                                <div className="space-y-3 pt-4 text-sm leading-6 text-[#81758d]">
                                    {t(answer)
                                        .split('\n\n')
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
                        {t('ready')}
                    </h2>
                    <p className="mt-5 text-[#81758d]">{t('realApp')}</p>
                    <a
                        href={appUrl}
                        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[#7046e8] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#5e35d1]"
                    >
                        {t('skip')} <ArrowRight className="size-4" />
                    </a>
                </div>
            </section>
        </>
    );
}
