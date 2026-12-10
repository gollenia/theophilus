import { ArrowUpRight, CircleHelp, FileText, LockKeyhole, Plus, Search, Settings2, Sparkles } from 'lucide-react';

type Props = { enabled: boolean; onOffer: (title: string) => void };

export function LandingMockup({ enabled, onOffer }: Props) {
    return (
        <div className="relative mx-auto mt-14 max-w-[980px] text-left sm:mt-20">
            <div className="absolute -inset-8 -z-10 rounded-full bg-violet-300/30 blur-3xl" />
            <div className="overflow-hidden rounded-xl border border-violet-200/80 bg-white shadow-[0_35px_90px_-28px_rgba(70,42,130,0.35)] sm:rounded-2xl">
                <div className="flex h-11 items-center gap-2 border-b border-[#eae6f3] bg-[#fbfaff] px-4">
                    <span className="size-2.5 rounded-full bg-[#f7b2aa]" />
                    <span className="size-2.5 rounded-full bg-[#f5d48e]" />
                    <span className="size-2.5 rounded-full bg-[#9ed7b7]" />
                    <span className="ml-4 truncate text-[11px] text-[#aaa2ba]">
                        Theophilus Workspace / Predigten / Entwurf
                    </span>
                </div>
                <div className="flex min-h-[330px] sm:min-h-[395px]">
                    <aside className="hidden w-52 shrink-0 border-r border-[#eeeaf4] bg-[#fbfaff] p-4 text-xs text-[#8d859e] sm:block">
                        <div className="mb-6 flex items-center gap-2 font-semibold text-[#302743]">
                            <div className="flex size-6 items-center justify-center rounded-md bg-[#eee8ff] text-[#7046e8]">
                                t
                            </div>{' '}
                            Mein Workspace
                        </div>
                        <div className="mb-5 flex items-center gap-2 rounded-md border border-[#eae6f3] bg-white px-2 py-2">
                            <Search className="size-3" /> Suche{' '}
                            <span className="ml-auto text-[9px] text-violet-500">PRO</span>
                        </div>
                        <div className="mb-2 flex items-center justify-between text-[10px] font-semibold tracking-wider uppercase">
                            Dokumente <Plus className="size-3" />
                        </div>
                        {['Meine Dokumente', 'Predigten', 'Musik', 'Hobbies'].map((item, index) => (
                            <div
                                key={item}
                                className={`mb-1 flex items-center gap-2 rounded-md px-2 py-2 ${index === 1 ? 'bg-[#eee9fc] font-medium text-[#594299]' : ''}`}
                            >
                                <FileText className="size-3.5" />
                                {item}
                            </div>
                        ))}
                        <div className="mt-12 flex items-center gap-2 border-t border-[#eeeaf4] pt-4">
                            <Settings2 className="size-3.5" /> Upgrade workspace
                        </div>
                    </aside>
                    <div className="flex-1 px-6 py-7 sm:px-12 sm:py-10">
                        <div className="mb-8 flex items-center justify-between text-[11px] text-[#aaa2ba]">
                            <span>
                                Predigten <span className="mx-1.5">/</span> Entwurf
                            </span>
                            <span className="flex items-center gap-1">
                                <CircleHelp className="size-3.5" /> Hilfe
                            </span>
                        </div>
                        <div className="mb-5 flex size-11 items-center justify-center rounded-xl bg-[#f0ebff] text-[#7046e8]">
                            <FileText className="size-5" />
                        </div>
                        <h3 className="font-serif text-[clamp(1.35rem,3vw,2rem)] leading-tight font-semibold tracking-tight text-[#241c33]">
                            Sola Gratia: Gottes Gnade allein
                        </h3>
                        <p className="mt-6 text-sm leading-7 text-[#6e657d]">
                            Durch Christus sind wir frei. Wir können für unser Heil weder etwas tun noch dafür bezahlen.
                        </p>
                        <p
                            className={`mt-2 text-sm leading-7 ${enabled ? 'text-[#9b91ab] blur-[3px] select-none' : 'text-[#6e657d]'}`}
                        >
                            Wir bekommen das Heil nicht durch unsere eigenen Werke, sondern allein durch Gottes Gnade.
                            Es ist ein Geschenk, das wir nicht verdienen können.
                        </p>
                        {enabled && (
                            <div className="mt-5 flex items-start gap-3 rounded-lg border border-[#e6ddfa] bg-[#f8f5ff] p-4">
                                <div className="rounded-lg bg-[#ede5ff] p-2 text-[#7046e8]">
                                    <LockKeyhole className="size-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold text-[#35294d]">
                                        Dein kostenloses Schreiblimit ist erreicht.
                                    </p>
                                    <p className="mt-1 text-[11px] text-[#8b7b9f]">
                                        Schalte Artikel mit über 1000 Wörtern mit Pro frei.
                                    </p>
                                    <button
                                        type="button"
                                        className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#7046e8] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5f36d0]"
                                        onClick={() => onOffer('Prayer Pro')}
                                    >
                                        <Sparkles className="size-3" /> Upgrade now <ArrowUpRight className="size-3" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <div className="absolute -right-3 -bottom-4 hidden rotate-3 items-center gap-2 rounded-lg border border-violet-100 bg-white px-4 py-2.5 text-xs font-medium text-[#5b4b73] shadow-lg sm:flex">
                <span className="size-2 rounded-full bg-emerald-400" /> 99,9 % mehr Synergie
            </div>
        </div>
    );
}
