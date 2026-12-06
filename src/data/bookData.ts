import ch01 from '../content/chapters/01.md?raw';
import ch02 from '../content/chapters/02.md?raw';
import ch03 from '../content/chapters/03.md?raw';
import ch04 from '../content/chapters/04.md?raw';
import ch05 from '../content/chapters/05.md?raw';
import ch06 from '../content/chapters/06.md?raw';
import ch07 from '../content/chapters/07.md?raw';
import ch08 from '../content/chapters/08.md?raw';
import ch09 from '../content/chapters/09.md?raw';
import ch10 from '../content/chapters/10.md?raw';
import ch11 from '../content/chapters/11.md?raw';
import ch12 from '../content/chapters/12.md?raw';
import ch13 from '../content/chapters/13.md?raw';
import ch14 from '../content/chapters/14.md?raw';
import ch15 from '../content/chapters/15.md?raw';

export interface ChapterItem {
  number: number;
  partNumber: number;
  title: string;
  fullHeading: string;
  content: string;
  body: string;
  wordCount: number;
  originalWordCount: number;
  status: 'expanded' | 'new';
  readingMinutes: number;
}

export interface BookPart {
  number: number;
  roman: string;
  title: string;
  epigraph: string;
  isNewPart: boolean;
  chapters: ChapterItem[];
  totalWords: number;
  originalWords: number;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function parseChapter(
  number: number,
  partNumber: number,
  raw: string,
  originalWordCount: number,
  status: 'expanded' | 'new'
): ChapterItem {
  const normalized = raw.replace(/\r\n/g, '\n').trim();
  const lines = normalized.split('\n');
  const firstLine = lines[0] || `### Chapter ${number}`;
  const fullHeading = firstLine.replace(/^###\s*/, '').trim();
  const title = fullHeading.replace(/^Chapter\s+\d+:\s*/i, '').trim();

  // Strip heading line and immediate leading divider line for clean rendering
  let bodyLines = lines.slice(1);
  while (bodyLines.length > 0 && (bodyLines[0].trim() === '' || bodyLines[0].trim() === '---')) {
    bodyLines.shift();
  }
  const body = bodyLines.join('\n').trim();
  const wordCount = countWords(normalized);
  const readingMinutes = Math.max(1, Math.round(wordCount / 240));

  return {
    number,
    partNumber,
    title,
    fullHeading,
    content: normalized,
    body,
    wordCount,
    originalWordCount,
    status,
    readingMinutes,
  };
}

export const CHAPTERS: ChapterItem[] = [
  parseChapter(1, 1, ch01, 3786, 'expanded'),
  parseChapter(2, 1, ch02, 5456, 'expanded'),
  parseChapter(3, 1, ch03, 3983, 'expanded'),
  parseChapter(4, 1, ch04, 4704, 'expanded'),
  parseChapter(5, 2, ch05, 3367, 'expanded'),
  parseChapter(6, 2, ch06, 2452, 'expanded'),
  parseChapter(7, 2, ch07, 0, 'new'),
  parseChapter(8, 3, ch08, 2152, 'expanded'),
  parseChapter(9, 3, ch09, 1914, 'expanded'),
  parseChapter(10, 3, ch10, 2150, 'expanded'),
  parseChapter(11, 4, ch11, 0, 'new'),
  parseChapter(12, 4, ch12, 0, 'new'),
  parseChapter(13, 4, ch13, 0, 'new'),
  parseChapter(14, 5, ch14, 2450, 'expanded'),
  parseChapter(15, 5, ch15, 0, 'new'),
];

const PART_DEFINITIONS = [
  {
    number: 1,
    roman: 'I',
    title: 'The Quantum Punchline',
    epigraph: 'In the beginning, there was nothing. Then someone dropped a coffee mug, and reality improvised.',
    isNewPart: false,
  },
  {
    number: 2,
    roman: 'II',
    title: 'The Cosmic Comedy Circuit',
    epigraph: 'Fame across twelve dimensions mostly means being asked to sign cereal boxes while buying milk.',
    isNewPart: false,
  },
  {
    number: 3,
    roman: 'III',
    title: 'The School of Absurdity',
    epigraph: 'Comedy cannot be manufactured on an assembly line, though a talking toaster can certainly try.',
    isNewPart: false,
  },
  {
    number: 4,
    roman: 'IV',
    title: 'The Multiverse Tour',
    epigraph: 'Wherever silence curdles into dread, someone eventually trips over an invisible ottoman.',
    isNewPart: true,
  },
  {
    number: 5,
    roman: 'V',
    title: 'The Ultimate Punchline',
    epigraph: 'The universe only laughs when somebody is brave enough to tell the truth out loud.',
    isNewPart: false,
  },
];

export const PARTS: BookPart[] = PART_DEFINITIONS.map((def) => {
  const partChapters = CHAPTERS.filter((c) => c.partNumber === def.number);
  return {
    ...def,
    chapters: partChapters,
    totalWords: partChapters.reduce((acc, c) => acc + c.wordCount, 0),
    originalWords: partChapters.reduce((acc, c) => acc + c.originalWordCount, 0),
  };
});

export const AUTHORS_NOTE = `Author's Note: And so our expanded journey comes to its close—at least until Year Two. Bam and Izzy have saved the universe, defeated cosmic copyright lawyers, built an academy out of starlight and flawed honesty, toured the bleakest corners of reality, and taught nothingness itself how to laugh.

But the joke never really ends, does it? It continues in every laugh, every shared cup of burnt coffee at three in the morning, every unfinished bridge, and every moment of courage when someone chooses joy over silence.

Thank you for reading The Joke of Gods.`;

export const TOTAL_ORIGINAL_WORDS = 32414;
export const TOTAL_EXPANDED_WORDS =
  CHAPTERS.reduce((acc, c) => acc + c.wordCount, 0) + countWords(AUTHORS_NOTE) + 120;
