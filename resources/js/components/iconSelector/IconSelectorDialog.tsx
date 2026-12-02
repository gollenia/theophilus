import type { ReactElement, ReactNode } from 'react';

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
    onSelectIcon: (iconType: 'emoji' | 'lucide', icon: string) => void;
    onUploadIcon?: (file: File) => void;
    open: boolean;
    preview?: ReactNode;
    title: string;
    trigger?: ReactElement;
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
}: IconSelectorDialogProps) {
    return (
        <Dialog onOpenChange={onOpenChange} open={open}>
            {trigger && <DialogTrigger render={trigger} />}
            <DialogContent className="max-w-2xl">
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
                <Tabs defaultValue="emoji">
                    <TabsList className="w-full">
                        <TabsTrigger value="emoji">Emojis</TabsTrigger>
                        <TabsTrigger value="lucide">Lucide</TabsTrigger>
                        {onUploadIcon && <TabsTrigger value="upload">Hochladen</TabsTrigger>}
                    </TabsList>
                    <TabsContent className="pt-2" value="emoji">
                        <EmojiSelector onSelect={(emoji) => onSelectIcon('emoji', emoji)} />
                    </TabsContent>
                    <TabsContent className="pt-2" value="lucide">
                        <LucideIconSelector onSelect={(icon) => onSelectIcon('lucide', icon)} />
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
