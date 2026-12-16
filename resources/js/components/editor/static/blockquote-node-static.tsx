import { SlateElement, type SlateElementProps } from 'platejs/static';

export function BlockquoteElementStatic(props: SlateElementProps) {
    const author = typeof props.element.author === 'string' ? props.element.author.trim() : '';
    return (
        <SlateElement as="blockquote" className="my-1 border-l-2 pl-6 italic" {...props}>
            {props.children}
            {author && <footer className="mt-2 text-sm not-italic text-muted-foreground">— {author}</footer>}
        </SlateElement>
    );
}
