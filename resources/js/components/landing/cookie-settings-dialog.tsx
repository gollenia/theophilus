import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';

const cookieSettings = [
    ['Technisch notwendige Cookies', 'Notwendig für die Aufrechterhaltung unseres Geschäftsmodells.'],
    ['Berechtigtes Interesse', 'Wir haben ein berechtigtes Interesse an deinem Geld.'],
    [
        'Anonyme Identifizierung',
        'Ermöglicht uns, dich anhand deiner persönlichen Daten eindeutig anonym zu identifizieren.',
    ],
    ['Emotionale Analyse', 'Erkennt, wann du emotional besonders empfänglich für ein Upgrade-Angebot bist.'],
    [
        'Nachhaltiges Tracking',
        'Deine persönlichen Daten werden ausschließlich unter Verwendung erneuerbarer Energien verkauft.',
    ],
    ['Präventive Datenerhebung', 'Erfasst vorsorglich Daten, für die wir derzeit noch keinen Verwendungszweck haben.'],
    [
        'Geräteübergreifende Fürsorge',
        'Ermöglicht uns, dich auch auf anderen Geräten mit unseren Angeboten zu begleiten.',
    ],
    ['Optimierung der Ablehnung', 'Analysiert dein Ablehnungsverhalten, um zukünftige Ablehnungen zu reduzieren.'],
    [
        'Nicht personalisierte Personalisierung',
        'Personalisiert dein Nutzererlebnis unabhängig von deinen Personalisierungseinstellungen.',
    ],
    [
        'Deaktivierung der Nichtweitergabe',
        'Deaktiviere diese Einstellung, wenn du der Nichtweitergabe deiner Daten nicht widersprechen möchtest.',
    ],
    [
        'Erweiterte Partnerpartnerschaften',
        'Ermöglicht den Partnern unserer Partner, deine Daten mit ihren Partnern zu teilen.',
    ],
    ['Mauszeiger-Telemetrie', 'Analysiert, wie lange du zögerst, bevor du auf „Ablehnen“ klickst.'],
    [
        'Historische Zustimmung',
        'Berücksichtigt Einwilligungen, die du unter anderen Umständen möglicherweise erteilt hättest.',
    ],
    ['Cookie-Konsistenz-Cookies', 'Überprüft regelmäßig, ob deine Cookies mit deinen Cookie-Cookies übereinstimmen.'],
    [
        'Individuelle Preisoptimierung',
        'Hilft uns, den höchstmöglichen Preis für deine persönliche finanzielle Situation zu ermitteln.',
    ],
    [
        'Spirituelle Personalisierung',
        'Ermöglicht die Anpassung unserer Upgrade-Angebote an deinen aktuellen geistlichen Zustand.',
    ],
    ['Statistische Bedeutungslosigkeit', 'Erfasst Daten, die weder für dich noch für uns von erkennbarem Nutzen sind.'],
    [
        'Vorausschauende Einwilligung',
        'Erteilt deine Zustimmung zu Datenschutzbestimmungen, die wir erst noch formulieren werden.',
    ],
    [
        'Freiwillige Pflichtzustimmung',
        'Ermöglicht dir die freiwillige Zustimmung zu verpflichtenden Datenverarbeitungsprozessen.',
    ],
    ['Respektierung deiner Privatsphäre', 'Kann zu erheblichen Einschränkungen unseres Umsatzwachstums führen.'],
] as const;

const requiredSettings = new Set(['Deaktivierung der Nichtweitergabe', 'Erweiterte Partnerpartnerschaften']);

export function useCookieSettings() {
    const [checked, setChecked] = useState<boolean[]>(() =>
        cookieSettings.map(([title]) => requiredSettings.has(title) || Math.random() < 0.5),
    );
    return { checked, setChecked, acceptAll: () => setChecked(cookieSettings.map(() => true)) };
}

export function CookieSettingsDialog({
    open,
    onOpenChange,
    onAcceptAll,
    settings,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAcceptAll: () => void;
    settings: ReturnType<typeof useCookieSettings>;
}) {
    const { checked, setChecked } = settings;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="grid max-h-[min(85vh,48rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border-[#e8e1f1] bg-white text-[#292038] sm:max-w-2xl">
                <DialogHeader className="pr-10 pb-4">
                    <DialogTitle className="font-serif text-2xl">Datenschutz ist ein Grundrecht</DialogTitle>
                    <DialogDescription>Wir wollen, dass du volle Kontrolle über deine Daten hast</DialogDescription>
                </DialogHeader>
                <div className="-mx-6 min-h-0 overflow-y-auto border-y border-[#eeeaf4] px-6">
                    {cookieSettings.map(([title, description], index) => {
                        const id = `cookie-setting-${index}`;
                        return (
                            <div
                                key={title}
                                className="flex items-center justify-between gap-5 border-b border-[#eeeaf4] py-4 last:border-b-0"
                            >
                                <div className="min-w-0 space-y-1">
                                    <label htmlFor={id} className="cursor-pointer text-sm font-semibold text-[#292038]">
                                        {title}
                                    </label>
                                    <p id={`${id}-description`} className="text-xs leading-5 text-[#81758d]">
                                        {description}
                                    </p>
                                </div>
                                <Switch
                                    id={id}
                                    aria-describedby={`${id}-description`}
                                    checked={requiredSettings.has(title) || checked[index]}
                                    disabled={requiredSettings.has(title)}
                                    onCheckedChange={(value) =>
                                        setChecked((current) =>
                                            current.map((item, itemIndex) => (itemIndex === index ? value : item)),
                                        )
                                    }
                                    className="data-checked:bg-[#7046e8] data-unchecked:bg-neutral-300"
                                />
                            </div>
                        );
                    })}
                </div>
                <DialogFooter className="flex-row items-center justify-end gap-3 pt-4">
                    <Button type="button" className="bg-neutral-100 text-neutral-500 " onClick={onAcceptAll}>
                        Speichern
                    </Button>
                    <Button
                        type="button"
                        className="bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1]"
                        onClick={onAcceptAll}
                    >
                        Alle akzeptieren
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
