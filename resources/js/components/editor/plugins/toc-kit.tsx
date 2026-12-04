import { TocPlugin, useTocElement, useTocElementState } from '@platejs/toc/react';
import { PlateElement, type PlateElementProps } from 'platejs/react';

function TocElement(props: PlateElementProps) {
    const state = useTocElementState();
    const { props: navigation } = useTocElement(state);

    return (
        <PlateElement {...props} className="my-3">
            <nav contentEditable={false} aria-label="Inhaltsverzeichnis" className="space-y-1">
                <p className="text-sm font-semibold">Inhaltsverzeichnis</p>
                {state.headingList.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Füge Überschriften hinzu, um das Inhaltsverzeichnis zu erstellen.
                    </p>
                ) : (
                    state.headingList.map((heading) => (
                        <button
                            key={heading.id}
                            type="button"
                            className="block w-full rounded py-1 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                            style={{ paddingLeft: `${Math.max(0, heading.depth - 1) * 1}rem` }}
                            aria-current={heading.id === state.activeContentId ? 'location' : undefined}
                            onClick={(event) => navigation.onClick(event, heading, 'smooth')}
                        >
                            {heading.title}
                        </button>
                    ))
                )}
            </nav>
            {props.children}
        </PlateElement>
    );
}

export const TocKit = [TocPlugin.withComponent(TocElement)];
