import { icons } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import { propertyTypes } from './propertyTypes';
import type { CollectionProperty } from './types';

export function PropertyIconSelector({
    property,
    onSelect,
}: {
    property: CollectionProperty;
    onSelect: (iconType: 'emoji' | 'lucide', icon: string) => void;
}) {
    const { t: tView } = useTranslation('collections');

    const [open, setOpen] = useState(false);
    const icon = property.configuration?.icon;
    const DefaultIcon = propertyTypes[property.type]?.icon ?? propertyTypes.text.icon;
    const Icon =
        property.configuration?.icon_type === 'lucide' && icon && icon in icons
            ? icons[icon as keyof typeof icons]
            : null;

    return (
        <IconSelectorDialog
            description={tView('propertyIconHint')}
            onOpenChange={setOpen}
            onSelectIcon={(iconType, selectedIcon) => {
                onSelect(iconType, selectedIcon);
                setOpen(false);
            }}
            open={open}
            title={tView('propertyIcon')}
            trigger={
                <Button
                    aria-label={tView('editPropertyIcon', { name: property.name })}
                    className="size-6"
                    size="icon-xs"
                    variant="ghost"
                    onClick={(event) => event.stopPropagation()}
                >
                    {property.configuration?.icon_type === 'emoji' && icon ? (
                        <span className="text-base leading-none">{icon}</span>
                    ) : Icon ? (
                        <Icon className="size-4" aria-hidden="true" />
                    ) : (
                        <DefaultIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                    )}
                </Button>
            }
        />
    );
}
