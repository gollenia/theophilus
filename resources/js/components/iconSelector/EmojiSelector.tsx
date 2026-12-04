import EmojiPicker, { type EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';

interface EmojiSelectorProps {
    onSelect: (emoji: string) => void;
}

export function EmojiSelector({ onSelect }: EmojiSelectorProps) {
    function handleEmojiClick(emoji: EmojiClickData): void {
        onSelect(emoji.emoji);
    }

    return (
        <EmojiPicker
            emojiStyle={EmojiStyle.NATIVE}
            height={380}
            onEmojiClick={handleEmojiClick}
            searchDisabled={false}
            theme={Theme.AUTO}
            width="100%"
        />
    );
}
