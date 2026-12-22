import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
    ['cookiesNecessary', 'cookiesNecessaryHint'],
    ['cookiesInterest', 'cookiesInterestHint'],
    ['cookiesIdentity', 'cookiesIdentityHint'],
    ['cookiesEmotion', 'cookiesEmotionHint'],
    ['cookiesSustain', 'cookiesSustainHint'],
    ['cookiesPrevent', 'cookiesPreventHint'],
    ['cookiesDevices', 'cookiesDevicesHint'],
    ['cookiesRefusal', 'cookiesRefusalHint'],
    ['cookiesPersonal', 'cookiesPersonalHint'],
    ['cookiesDisclosure', 'cookiesDisclosureHint'],
    ['cookiesPartners', 'cookiesPartnersHint'],
    ['cookiesMouse', 'cookiesMouseHint'],
    ['cookiesHistory', 'cookiesHistoryHint'],
    ['cookiesConsistency', 'cookiesConsistencyHint'],
    ['cookiesPrices', 'cookiesPricesHint'],
    ['cookiesSpiritual', 'cookiesSpiritualHint'],
    ['cookiesStats', 'cookiesStatsHint'],
    ['cookiesFuture', 'cookiesFutureHint'],
    ['cookiesMandatory', 'cookiesMandatoryHint'],
    ['cookiesPrivacy', 'cookiesPrivacyHint'],
] as const;

const requiredSettings = new Set(['cookiesDisclosure', 'cookiesPartners']);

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
    const { t } = useTranslation('landing');

    const { checked, setChecked } = settings;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="grid max-h-[min(85vh,48rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden border-[#e8e1f1] bg-white text-[#292038] sm:max-w-2xl">
                <DialogHeader className="pr-10 pb-4">
                    <DialogTitle className="font-serif text-2xl">{t('privacyRight')}</DialogTitle>
                    <DialogDescription>{t('control')}</DialogDescription>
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
                                        {t(title)}
                                    </label>
                                    <p id={`${id}-description`} className="text-xs leading-5 text-[#81758d]">
                                        {t(description)}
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
                        {t('save')}
                    </Button>
                    <Button
                        type="button"
                        className="bg-[#7046e8] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#5e35d1]"
                        onClick={onAcceptAll}
                    >
                        {t('acceptAll')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
