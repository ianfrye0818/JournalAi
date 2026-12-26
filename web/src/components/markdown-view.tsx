import { Fragment, type ReactNode } from 'react';

import { parseMarkdown, type Inline } from '@/lib/markdown';
import { cn } from '@/lib/utils';

function Spans({ content }: { content: Inline[] }) {
  return content.map((span, i) => {
    let node: ReactNode = span.text;
    if (span.italic) node = <em>{node}</em>;
    if (span.bold) node = <strong className="font-semibold">{node}</strong>;
    return <Fragment key={i}>{node}</Fragment>;
  });
}

/** Serif reading view for an entry's markdown body. */
export function MarkdownView({ source }: { source: string }) {
  return (
    <div className="prose-entry flex flex-col gap-4">
      {parseMarkdown(source).map((block, i) => {
        switch (block.kind) {
          case 'heading': {
            // The entry's title is the page's h1.
            const Tag = block.level === 3 ? 'h3' : 'h2';
            return (
              <Tag
                key={i}
                className={cn('font-semibold', { 1: 'text-2xl', 2: 'text-xl', 3: '' }[block.level])}
              >
                <Spans content={block.content} />
              </Tag>
            );
          }
          case 'paragraph':
            return (
              <p key={i}>
                <Spans content={block.content} />
              </p>
            );
          case 'quote':
            return (
              <blockquote key={i} className="border-l-3 border-accent-soft pl-4 text-ink-2 italic">
                <Spans content={block.content} />
              </blockquote>
            );
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';
            return (
              <Tag
                key={i}
                className={cn(
                  'flex flex-col gap-1 pl-6 marker:text-ink-2',
                  block.ordered ? 'list-decimal' : 'list-disc',
                )}
              >
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Spans content={item} />
                  </li>
                ))}
              </Tag>
            );
          }
          case 'rule':
            return <hr key={i} className="my-2 border-line" />;
        }
      })}
    </div>
  );
}
