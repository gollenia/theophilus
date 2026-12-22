import EmojiPicker, { type EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';
import { useTranslation } from 'react-i18next';

interface EmojiSelectorProps {
    onSelect: (emoji: string) => void;
}

export function EmojiSelector({ onSelect }: EmojiSelectorProps) {
    const { t } = useTranslation('common');
    function handleEmojiClick(emoji: EmojiClickData): void {
        onSelect(emoji.emoji);
    }

    return (
        <EmojiPicker
            emojiStyle={EmojiStyle.NATIVE}
            height={380}
            onEmojiClick={handleEmojiClick}
            searchDisabled={false}
            searchPlaceholder={t('icon.emojiSearch')}
            previewConfig={{ defaultCaption: t('icon.emojiPreview') }}
            theme={Theme.AUTO}
            width="100%"
        />
    );
}
