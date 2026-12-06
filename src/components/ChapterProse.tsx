import React from 'react';

interface ChapterProseProps {
  body: string;
  fontSizeClass: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Safe React-node inline parser for **bold** and *italic* without raw HTML injection
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={keyCounter++} className="font-semibold text-stone-900 dark:text-stone-100">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={keyCounter++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export const ChapterProse: React.FC<ChapterProseProps> = ({ body, fontSizeClass }) => {
  const blocks = body.split(/\n{2,}/);
  let renderedFirstParagraph = false;

  return (
    <div className={`font-prose ${fontSizeClass} leading-[1.82] text-stone-800 dark:text-stone-200 space-y-6`}>
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed === '---') {
          return (
            <div
              key={index}
              className="py-6 flex items-center justify-center gap-4 text-stone-400 dark:text-stone-600 select-none"
              aria-hidden="true"
            >
              <span className="h-px w-12 bg-stone-300 dark:bg-stone-700" />
              <span className="font-display text-sm tracking-[0.4em]">* * *</span>
              <span className="h-px w-12 bg-stone-300 dark:bg-stone-700" />
            </div>
          );
        }

        const isOpeningParagraph = !renderedFirstParagraph && /^[A-Za-z"']/.test(trimmed);
        if (isOpeningParagraph) {
          renderedFirstParagraph = true;
        }

        const isCenteredQuote =
          trimmed.startsWith('**') && trimmed.endsWith('**') && trimmed.length < 180;

        if (isCenteredQuote) {
          return (
            <p
              key={index}
              className="my-6 py-4 border-y border-stone-200 dark:border-stone-800 text-center font-display text-base sm:text-lg tracking-wide text-stone-900 dark:text-stone-100"
            >
              {renderInlineFormatting(trimmed)}
            </p>
          );
        }

        return (
          <p
            key={index}
            className={
              isOpeningParagraph
                ? 'first-letter:font-display first-letter:text-5xl first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.88] first-letter:text-[#1E3A8A] dark:first-letter:text-sky-300'
                : undefined
            }
          >
            {renderInlineFormatting(trimmed)}
          </p>
        );
      })}
    </div>
  );
};
