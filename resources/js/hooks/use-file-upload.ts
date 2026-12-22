// Adapted from @reui/use-file-upload for immediate, single-file uploads with localized errors.
import { type ChangeEvent, useRef } from 'react';

interface FileUploadOptions {
    accept: readonly string[];
    maxSize: number;
    onFileAdded: (file: File) => void;
    onError: (reason: 'tooLarge' | 'invalidType') => void;
}

export function useFileUpload({ accept, maxSize, onFileAdded, onError }: FileUploadOptions) {
    const inputRef = useRef<HTMLInputElement>(null);

    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        if (file.size > maxSize) return onError('tooLarge');
        if (file.type && !accept.includes(file.type)) return onError('invalidType');
        onFileAdded(file);
    }

    return {
        openFileDialog: () => inputRef.current?.click(),
        getInputProps: () => ({
            type: 'file',
            ref: inputRef,
            accept: accept.join(','),
            onChange: handleFileChange,
        }),
    };
}
