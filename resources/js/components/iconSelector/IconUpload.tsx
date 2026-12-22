import { ImageUp } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface IconUploadProps {
    onUpload: (file: File) => void;
}

export function IconUpload({ onUpload }: IconUploadProps) {
    const { t } = useTranslation('common');
    const fileInput = useRef<HTMLInputElement>(null);

    function handleFileChange(file: File | undefined): void {
        if (file) {
            onUpload(file);
        }
    }

    return (
        <div className="grid gap-3 rounded-lg border border-dashed p-6 text-center">
            <ImageUp aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
            <div className="space-y-1">
                <p className="font-medium">{t('icon.uploadFile')}</p>
                <p className="text-sm text-muted-foreground">{t('icon.maxSize')}</p>
            </div>
            <Input
                accept="image/png,image/svg+xml"
                className="sr-only"
                onChange={(event) => handleFileChange(event.target.files?.[0])}
                ref={fileInput}
                type="file"
            />
            <Button onClick={() => fileInput.current?.click()} type="button" variant="outline">
                {t('icon.chooseFile')}
            </Button>
        </div>
    );
}
