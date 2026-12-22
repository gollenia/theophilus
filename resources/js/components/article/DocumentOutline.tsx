import { cn } from 'cn';
import { ListTree } from 'lucide-react';
import type { OutlineHeading } from '@/components/editor/document-outline';
import { InspectorSection } from '@/components/ui/inspector-section';

export function DocumentOutline({
    headings,
    onNavigate,
}: {
    headings: OutlineHeading[];
    onNavigate: (heading: OutlineHeading) => void;
}) {
    const topLevel = Math.min(...headings.map((heading) => heading.depth));
    return (
        <InspectorSection title="Inhaltsverzeichnis" icon={<ListTree />}>
            {headings.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">
                    Füge Überschriften hinzu, um das Inhaltsverzeichnis zu erstellen.
                </p>
            ) : (
                <nav aria-label="Inhaltsverzeichnis">
                    {headings.map((heading) => (
                        <button
                            key={heading.id ?? heading.path.join('.')}
                            type="button"
                            className={cn(
                                'block w-full cursor-pointer wrap-anywhere rounded-md py-1 text-left text-sm hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
                                heading.depth > topLevel && 'text-muted-foreground',
                            )}
                            style={{ paddingLeft: `${(heading.depth - topLevel) * 0.75}rem` }}
                            onClick={() => onNavigate(heading)}
                        >
                            {heading.title}
                        </button>
                    ))}
                </nav>
            )}
        </InspectorSection>
    );
}
