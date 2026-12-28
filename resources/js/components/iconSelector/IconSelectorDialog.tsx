import { type ReactElement, type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { EmojiSelector } from './EmojiSelector';
import { IconUpload } from './IconUpload';
import { LucideIconSelector } from './LucideIconSelector';

interface IconSelectorDialogProps {
    description: string;
    error?: string;
    onOpenChange: (open: boolean) => void;
    onSelectIcon: (iconType: 'emoji' | 'lucide', icon: string, color?: string | null) => void;
    onUploadIcon?: (file: File) => void;
    open: boolean;
    preview?: ReactNode;
    title: string;
    trigger?: ReactElement;
    enableColor?: boolean;
    currentIcon?: string | null;
    initialColor?: string | null;
}

export function IconSelectorDialog({
    description,
    error,
    onOpenChange,
    onSelectIcon,
    onUploadIcon,
    open,
    preview,
    title,
    trigger,
    currentIcon,
    enableColor = false,
    initialColor = null,
}: IconSelectorDialogProps) {
    const { t } = useTranslation('common');
    const [color, setColor] = useState(initialColor);
    useEffect(() => {
        if (open) setColor(initialColor);
    }, [open, initialColor]);
    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            {trigger && <DialogTrigger render={trigger} />}
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                {preview}
                <Tabs defaultValue={currentIcon ? 'lucide' : 'emoji'}>
                    <TabsList className="w-full">
                        <TabsTrigger value="emoji">{t('icon.emoji')}</TabsTrigger>
                        <TabsTrigger value="lucide">Lucide</TabsTrigger>
                        {onUploadIcon && <TabsTrigger value="upload">{t('icon.upload')}</TabsTrigger>}
                    </TabsList>
                    <TabsContent className="pt-2" value="emoji">
                        <EmojiSelector onSelect={(emoji) => onSelectIcon('emoji', emoji)} />
                    </TabsContent>
                    <TabsContent className="pt-2" value="lucide">
                        <LucideIconSelector
                            onSelect={(icon, selectedColor) =>
                                onSelectIcon('lucide', icon, enableColor ? selectedColor : undefined)
                            }
                            currentIcon={currentIcon}
                            color={enableColor ? color : undefined}
                            onColorChange={enableColor ? setColor : undefined}
                        />
                    </TabsContent>
                    {onUploadIcon && (
                        <TabsContent className="pt-2" value="upload">
                            <IconUpload onUpload={onUploadIcon} />
                        </TabsContent>
                    )}
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
