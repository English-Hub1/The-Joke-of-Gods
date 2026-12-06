import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {
  AUTHORS_NOTE,
  BookPart,
  CHAPTERS,
  ChapterItem,
  PARTS,
  TOTAL_EXPANDED_WORDS,
  TOTAL_ORIGINAL_WORDS,
} from './data/bookData';
import { ChapterProse } from './components/ChapterProse';

type ViewMode = 'manuscript' | 'contents' | 'wordcount' | 'search';
type FontScale = 'sm' | 'md' | 'lg';

const FONT_CLASS_MAP: Record<FontScale, string> = {
  sm: 'text-[16px]',
  md: 'text-[18px]',
  lg: 'text-[20px]',
};

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('manuscript');
  const [activeChapterNum, setActiveChapterNum] = useState<number>(1);
  const [fontScale, setFontScale] = useState<FontScale>('md');
  const [isDark, setIsDark] = useState<boolean>(false);
  const [mobileTocOpen, setMobileTocOpen] = useState<boolean>(false);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const readingTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeChapterNum, viewMode]);

  const activeChapter: ChapterItem = useMemo(
    () => CHAPTERS.find((c) => c.number === activeChapterNum) || CHAPTERS[0],
    [activeChapterNum]
  );

  const activePart: BookPart = useMemo(
    () => PARTS.find((p) => p.number === activeChapter.partNumber) || PARTS[0],
    [activeChapter]
  );

  const chapterWordTotal = useMemo(
    () => CHAPTERS.reduce((acc, c) => acc + c.wordCount, 0),
    []
  );

  const newChaptersCount = useMemo(
    () => CHAPTERS.filter((c) => c.status === 'new').length,
    []
  );

  const wordsAddedTotal = TOTAL_EXPANDED_WORDS - TOTAL_ORIGINAL_WORDS;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{
      chapter: ChapterItem;
      part: BookPart;
      matches: number;
      snippet: string;
    }> = [];

    for (const ch of CHAPTERS) {
      const haystack = ch.content.toLowerCase();
      let idx = haystack.indexOf(q);
      if (idx === -1) continue;

      let count = 0;
      let scan = idx;
      while (scan !== -1) {
        count++;
        scan = haystack.indexOf(q, scan + q.length);
      }

      const start = Math.max(0, idx - 85);
      const end = Math.min(ch.content.length, idx + q.length + 145);
      const rawSnippet = ch.content.slice(start, end).replace(/\s+/g, ' ').trim();
      const snippet = `${start > 0 ? '...' : ''}${rawSnippet}${end < ch.content.length ? '...' : ''}`;
      const part = PARTS.find((p) => p.number === ch.partNumber) || PARTS[0];

      results.push({ chapter: ch, part, matches: count, snippet });
    }
    return results;
  }, [searchQuery]);

  const selectChapter = (num: number) => {
    setActiveChapterNum(num);
    setViewMode('manuscript');
    setMobileTocOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadManuscript = () => {
    const link = document.createElement('a');
    link.href = '/The_Joke_of_Gods_Expanded.txt';
    link.download = 'The_Joke_of_Gods_Expanded.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#141311] text-[#1C1917] dark:text-[#EAE6DF] transition-colors duration-200">
      {/* Reading depth progress rail */}
      <div
        className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#1E3A8A] dark:bg-sky-400 transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 dark:bg-[#141311]/95 backdrop-blur-sm border-b border-[#E5DFD5] dark:border-[#2C2925]">
        <div className="max-w-[1380px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setViewMode('manuscript')}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EB] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] cursor-pointer"
          >
            The Joke of Gods
          </button>

          {/* Zone 2: Four single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-sans font-medium text-stone-600 dark:text-stone-400"
          >
            {(
              [
                ['manuscript', 'Manuscript'],
                ['contents', 'Contents'],
                ['wordcount', 'Word Count'],
                ['search', 'Search'],
              ] as Array<[ViewMode, string]>
            ).map(([mode, label]) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setViewMode(mode);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] ${
                    active
                      ? 'text-[#1E3A8A] dark:text-sky-300 border-[#1E3A8A] dark:border-sky-300'
                      : 'border-transparent hover:text-[#1C1917] dark:hover:text-[#F5F2EB]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadManuscript}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-sans font-medium tracking-wide bg-[#1E3A8A] hover:bg-[#172D6B] dark:bg-sky-700 dark:hover:bg-sky-600 text-white rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .TXT</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden border-b border-[#E5DFD5] dark:border-[#2C2925] bg-[#F4EFE6] dark:bg-[#1A1815] px-4 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 overflow-x-auto text-xs font-sans font-medium">
          {(
            [
              ['manuscript', 'Manuscript'],
              ['contents', 'Contents'],
              ['wordcount', 'Word Count'],
              ['search', 'Search'],
            ] as Array<[ViewMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-2.5 py-1.5 rounded whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === mode
                  ? 'bg-[#1E3A8A] text-white dark:bg-sky-700'
                  : 'text-stone-700 dark:text-stone-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {viewMode === 'manuscript' && (
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            aria-label="Toggle chapter index"
            className="p-2 text-stone-700 dark:text-stone-300 shrink-0 cursor-pointer"
          >
            {mobileTocOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Editorial Edition Masthead & Operational Toolbar */}
      <section className="border-b border-[#E5DFD5] dark:border-[#2C2925] bg-[#F6F2EA] dark:bg-[#191714]">
        <div className="max-w-[1380px] mx-auto px-6 py-8 md:py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="font-sans text-xs uppercase tracking-[0.18em] text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Walusimbi Leon</span>
              <span aria-hidden="true">·</span>
              <span>Expanded Edition</span>
              <span aria-hidden="true">·</span>
              <span className="font-data">{TOTAL_EXPANDED_WORDS.toLocaleString()} Words</span>
              <span aria-hidden="true">·</span>
              <span>5 Parts, 15 Chapters</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F2EB] mt-2 leading-[1.15] [text-wrap:balance]">
              The Joke of Gods: Complete Expanded Manuscript
            </h1>
            <p className="font-prose text-base text-stone-600 dark:text-stone-300 mt-3 leading-relaxed">
              Every original chapter deepened with new scenes and dialogue, joined by five brand-new
              chapters—expanding the novel from{' '}
              <span className="font-data text-sm">{TOTAL_ORIGINAL_WORDS.toLocaleString()}</span> to{' '}
              <span className="font-data text-sm font-medium text-[#1E3A8A] dark:text-sky-300">
                {TOTAL_EXPANDED_WORDS.toLocaleString()}
              </span>{' '}
              words.
            </p>
          </div>

          {/* Workspace Reading Controls */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              className="inline-flex items-center p-1 bg-[#EAE4D9] dark:bg-[#23201C] rounded-md border border-[#DDD5C7] dark:border-[#322E29]"
              role="group"
              aria-label="Text size"
            >
              {(
                [
                  ['sm', 'Small'],
                  ['md', 'Standard'],
                  ['lg', 'Large'],
                ] as Array<[FontScale, string]>
              ).map(([scale, label]) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => setFontScale(scale)}
                  className={`px-3 py-1.5 text-xs font-sans font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    fontScale === scale
                      ? 'bg-[#FBF9F5] dark:bg-[#141311] text-[#1C1917] dark:text-[#F5F2EB] shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-sans font-medium rounded-md border border-[#DDD5C7] dark:border-[#322E29] bg-[#FBF9F5] dark:bg-[#23201C] text-stone-700 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Paper Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Night Mode</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-[1380px] mx-auto px-6 py-10">
        {viewMode === 'manuscript' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start" ref={readingTopRef}>
            {/* Left Sidebar: Part & Chapter Index */}
            <aside
              className={`${
                mobileTocOpen ? 'block' : 'hidden'
              } lg:block lg:col-span-3 lg:sticky lg:top-24 border border-[#E5DFD5] dark:border-[#2C2925] bg-[#F6F2EA]/70 dark:bg-[#191714] rounded-md p-5 max-h-[calc(100vh-8rem)] overflow-y-auto`}
              aria-label="Book table of contents"
            >
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5DFD5] dark:border-[#2C2925]">
                <span className="font-sans text-xs uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
                  Table of Contents
                </span>
                <span className="font-data text-xs text-stone-500 dark:text-stone-400">
                  15 Ch.
                </span>
              </div>

              <div className="space-y-6">
                {PARTS.map((part) => (
                  <div key={part.number}>
                    <div className="mb-2">
                      <div className="font-sans text-[11px] uppercase tracking-[0.14em] text-[#1E3A8A] dark:text-sky-300 font-semibold">
                        Part {part.roman} {part.isNewPart ? '· New Part' : ''}
                      </div>
                      <div className="font-display text-sm font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                        {part.title}
                      </div>
                    </div>

                    <ul className="space-y-1">
                      {part.chapters.map((ch) => {
                        const isActive = ch.number === activeChapter.number;
                        return (
                          <li key={ch.number}>
                            <button
                              type="button"
                              onClick={() => selectChapter(ch.number)}
                              className={`w-full text-left px-2.5 py-2 rounded transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[#1E3A8A]/10 dark:bg-sky-400/15 text-[#1E3A8A] dark:text-sky-300'
                                  : 'hover:bg-[#ECE6DA] dark:hover:bg-[#24211D] text-stone-700 dark:text-stone-300'
                              }`}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-sans text-xs font-medium truncate">
                                  {String(ch.number).padStart(2, '0')}. {ch.title}
                                </span>
                                <span className="font-data text-[11px] text-stone-500 dark:text-stone-400 shrink-0">
                                  {ch.wordCount.toLocaleString()}
                                </span>
                              </div>
                              <div className="font-sans text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                                {ch.status === 'new' ? 'New chapter' : 'Expanded'}
                                <span aria-hidden="true"> · </span>
                                {ch.readingMinutes} min read
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </aside>

            {/* Center Reading Canvas */}
            <article className="lg:col-span-6 lg:col-start-4">
              <div className="max-w-prose mx-auto">
                {/* Part & Chapter Header */}
                <div className="pb-6 mb-8 border-b border-[#E5DFD5] dark:border-[#2C2925]">
                  <div className="font-sans text-xs uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[#1E3A8A] dark:text-sky-300 font-semibold">
                      Part {activePart.roman}: {activePart.title}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeChapter.status === 'new'
                        ? 'New Chapter'
                        : 'Expanded Chapter'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-data">{activeChapter.wordCount.toLocaleString()} words</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChapter.readingMinutes} min read</span>
                  </div>

                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F2EB] mt-3 leading-tight [text-wrap:balance]">
                    Chapter {activeChapter.number}: {activeChapter.title}
                  </h2>

                  <p className="font-prose italic text-sm sm:text-base text-stone-600 dark:text-stone-400 mt-3">
                    {activePart.epigraph}
                  </p>
                </div>

                {/* Book Prose */}
                <ChapterProse
                  body={activeChapter.body}
                  fontSizeClass={FONT_CLASS_MAP[fontScale]}
                />

                {/* Author's Note at the end of Chapter 15 */}
                {activeChapter.number === CHAPTERS.length && (
                  <div className="mt-12 pt-8 border-t border-[#E5DFD5] dark:border-[#2C2925] space-y-4">
                    <div className="font-sans text-xs uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
                      Closing Note
                    </div>
                    {AUTHORS_NOTE.split('\n\n').map((para, i) => (
                      <p
                        key={i}
                        className="font-prose italic text-base leading-relaxed text-stone-700 dark:text-stone-300"
                      >
                        {para}
                      </p>
                    ))}
                    <div className="pt-4 font-display text-lg font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                      The End — Walusimbi Leon
                    </div>
                  </div>
                )}

                {/* Chapter Pagination */}
                <nav
                  aria-label="Chapter pagination"
                  className="mt-14 pt-8 border-t border-[#E5DFD5] dark:border-[#2C2925] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
                >
                  {activeChapter.number > 1 ? (
                    <button
                      type="button"
                      onClick={() => selectChapter(activeChapter.number - 1)}
                      className="inline-flex items-center gap-3 px-4 py-3 text-left rounded-md border border-[#E5DFD5] dark:border-[#2C2925] hover:border-stone-400 dark:hover:border-stone-500 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 text-stone-500 shrink-0" aria-hidden="true" />
                      <div>
                        <div className="font-sans text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          Previous Chapter
                        </div>
                        <div className="font-display text-sm font-medium text-[#1C1917] dark:text-[#F5F2EB]">
                          {CHAPTERS[activeChapter.number - 2].number}.{' '}
                          {CHAPTERS[activeChapter.number - 2].title}
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div />
                  )}

                  {activeChapter.number < CHAPTERS.length ? (
                    <button
                      type="button"
                      onClick={() => selectChapter(activeChapter.number + 1)}
                      className="inline-flex items-center justify-end gap-3 px-4 py-3 text-right rounded-md border border-[#E5DFD5] dark:border-[#2C2925] hover:border-[#1E3A8A] dark:hover:border-sky-400 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="font-sans text-[11px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          Next Chapter
                        </div>
                        <div className="font-display text-sm font-medium text-[#1C1917] dark:text-[#F5F2EB]">
                          {CHAPTERS[activeChapter.number].number}.{' '}
                          {CHAPTERS[activeChapter.number].title}
                        </div>
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-[#1E3A8A] dark:text-sky-300 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDownloadManuscript}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-sans font-medium bg-[#1E3A8A] hover:bg-[#172D6B] text-white rounded-md transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download Full Manuscript (.TXT)</span>
                    </button>
                  )}
                </nav>
              </div>
            </article>

            {/* Right Margin Rail: Edition Provenance & Chapter Stats */}
            <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-6">
              <div className="border border-[#E5DFD5] dark:border-[#2C2925] bg-[#F6F2EA]/70 dark:bg-[#191714] rounded-md p-5">
                <div className="font-sans text-xs uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400 pb-3 mb-4 border-b border-[#E5DFD5] dark:border-[#2C2925]">
                  Edition Ledger
                </div>

                <dl className="space-y-3 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="font-sans text-stone-600 dark:text-stone-400">
                      Current Chapter
                    </dt>
                    <dd className="font-data font-medium text-[#1C1917] dark:text-[#F5F2EB]">
                      {activeChapter.wordCount.toLocaleString()} words
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="font-sans text-stone-600 dark:text-stone-400">
                      Part {activePart.roman} Total
                    </dt>
                    <dd className="font-data text-[#1C1917] dark:text-[#F5F2EB]">
                      {activePart.totalWords.toLocaleString()} words
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-[#E5DFD5] dark:border-[#2C2925] flex items-baseline justify-between gap-2">
                    <dt className="font-sans text-stone-600 dark:text-stone-400">
                      Full Book Total
                    </dt>
                    <dd className="font-data font-semibold text-[#1E3A8A] dark:text-sky-300">
                      {TOTAL_EXPANDED_WORDS.toLocaleString()} words
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="font-sans text-stone-600 dark:text-stone-400">
                      Added Since Draft
                    </dt>
                    <dd className="font-data text-stone-700 dark:text-stone-300">
                      +{wordsAddedTotal.toLocaleString()} words
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="border border-[#E5DFD5] dark:border-[#2C2925] rounded-md p-5">
                <div className="font-sans text-xs uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400 mb-3">
                  Jump to New Chapters
                </div>
                <ul className="space-y-2">
                  {CHAPTERS.filter((c) => c.status === 'new').map((ch) => (
                    <li key={ch.number}>
                      <button
                        type="button"
                        onClick={() => selectChapter(ch.number)}
                        className="w-full text-left font-sans text-xs text-stone-700 dark:text-stone-300 hover:text-[#1E3A8A] dark:hover:text-sky-300 flex items-baseline justify-between gap-2 py-1 cursor-pointer"
                      >
                        <span className="truncate">
                          Ch. {ch.number}: {ch.title}
                        </span>
                        <span className="font-data text-[11px] text-stone-500 shrink-0">
                          {ch.wordCount.toLocaleString()}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        )}

        {viewMode === 'contents' && (
          <section className="max-w-4xl mx-auto space-y-10">
            <div className="pb-6 border-b border-[#E5DFD5] dark:border-[#2C2925]">
              <h2 className="font-display text-3xl font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                Complete Five-Part Structure
              </h2>
              <p className="font-prose text-base text-stone-600 dark:text-stone-300 mt-2">
                Browse all five parts and fifteen chapters of the expanded edition. Select any
                chapter to open it in the manuscript reader.
              </p>
            </div>

            <div className="space-y-10">
              {PARTS.map((part) => (
                <div
                  key={part.number}
                  className="border border-[#E5DFD5] dark:border-[#2C2925] rounded-md p-6 sm:p-8 bg-[#F6F2EA]/50 dark:bg-[#191714]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#E5DFD5] dark:border-[#2C2925]">
                    <div>
                      <div className="font-sans text-xs uppercase tracking-[0.16em] text-[#1E3A8A] dark:text-sky-300 font-semibold">
                        Part {part.roman}
                        {part.isNewPart ? ' · Newly Added Part' : ' · Expanded Part'}
                      </div>
                      <h3 className="font-display text-2xl font-semibold text-[#1C1917] dark:text-[#F5F2EB] mt-1">
                        {part.title}
                      </h3>
                    </div>
                    <div className="font-data text-sm text-stone-600 dark:text-stone-400 shrink-0">
                      {part.totalWords.toLocaleString()} words
                    </div>
                  </div>

                  <p className="font-prose italic text-sm text-stone-600 dark:text-stone-400 mt-3 mb-6">
                    {part.epigraph}
                  </p>

                  <div className="divide-y divide-[#E5DFD5] dark:divide-[#2C2925]">
                    {part.chapters.map((ch) => (
                      <button
                        key={ch.number}
                        type="button"
                        onClick={() => selectChapter(ch.number)}
                        className="w-full py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[#EFE9DD]/60 dark:hover:bg-[#23201C] px-3 -mx-3 rounded transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="font-display text-lg font-medium text-[#1C1917] dark:text-[#F5F2EB]">
                            Chapter {ch.number}: {ch.title}
                          </div>
                          <div className="font-sans text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                            {ch.status === 'new'
                              ? 'Newly written chapter'
                              : `Expanded from ${ch.originalWordCount.toLocaleString()} original words`}
                            <span aria-hidden="true"> · </span>
                            <span>{ch.readingMinutes} min read</span>
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-3 shrink-0">
                          <span className="font-data text-sm text-stone-700 dark:text-stone-300">
                            {ch.wordCount.toLocaleString()} words
                          </span>
                          <BookOpen
                            className="w-4 h-4 text-[#1E3A8A] dark:text-sky-300"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {viewMode === 'wordcount' && (
          <section className="max-w-5xl mx-auto space-y-10">
            <div className="pb-6 border-b border-[#E5DFD5] dark:border-[#2C2925]">
              <h2 className="font-display text-3xl font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                Word Count & Expansion Verification
              </h2>
              <p className="font-prose text-base text-stone-600 dark:text-stone-300 mt-2">
                Detailed ledger comparing the original ten-chapter draft against the expanded
                five-part, fifteen-chapter edition.
              </p>
            </div>

            {/* 4-Column Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ['Original Manuscript', `${TOTAL_ORIGINAL_WORDS.toLocaleString()}`, '10 chapters cleaned'],
                ['Expanded Manuscript', `${TOTAL_EXPANDED_WORDS.toLocaleString()}`, 'Target: 50,000+ words'],
                ['Net Expansion', `+${wordsAddedTotal.toLocaleString()}`, `${newChaptersCount} brand-new chapters added`],
                ['Chapter Prose Total', `${chapterWordTotal.toLocaleString()}`, 'Across 5 Parts & 15 Chapters'],
              ].map(([label, metric, sub]) => (
                <div
                  key={label}
                  className="border border-[#E5DFD5] dark:border-[#2C2925] bg-[#F6F2EA]/70 dark:bg-[#191714] rounded-md p-5"
                >
                  <div className="font-sans text-xs uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
                    {label}
                  </div>
                  <div className="font-data text-2xl font-semibold text-[#1C1917] dark:text-[#F5F2EB] mt-2">
                    {metric}
                  </div>
                  <div className="font-sans text-xs text-stone-600 dark:text-stone-400 mt-1">
                    {sub}
                  </div>
                </div>
              ))}
            </div>

            {/* Tabular Breakdown */}
            <div className="border border-[#E5DFD5] dark:border-[#2C2925] rounded-md overflow-x-auto bg-[#FBF9F5] dark:bg-[#191714]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5DFD5] dark:border-[#2C2925] bg-[#F4EFE6] dark:bg-[#211E1A] font-sans text-xs uppercase tracking-[0.12em] text-stone-600 dark:text-stone-300">
                    <th className="py-3.5 px-4">Part / Chapter</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Original</th>
                    <th className="py-3.5 px-4 text-right">Expanded</th>
                    <th className="py-3.5 px-4 text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DFD5] dark:divide-[#2C2925] text-sm">
                  {PARTS.map((part) => (
                    <React.Fragment key={part.number}>
                      <tr className="bg-[#F8F5EE] dark:bg-[#1D1B18] font-medium">
                        <td className="py-3 px-4 font-display text-[#1E3A8A] dark:text-sky-300">
                          Part {part.roman}: {part.title}
                        </td>
                        <td className="py-3 px-4 font-sans text-xs text-stone-500 dark:text-stone-400">
                          {part.isNewPart ? 'New Part' : 'Expanded Part'}
                        </td>
                        <td className="py-3 px-4 font-data text-right text-stone-600 dark:text-stone-400">
                          {part.originalWords.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-data text-right font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                          {part.totalWords.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-data text-right text-[#1E3A8A] dark:text-sky-300">
                          +{(part.totalWords - part.originalWords).toLocaleString()}
                        </td>
                      </tr>
                      {part.chapters.map((ch) => (
                        <tr
                          key={ch.number}
                          className="hover:bg-[#F4EFE6]/60 dark:hover:bg-[#23201C] transition-colors"
                        >
                          <td className="py-2.5 px-4 pl-8">
                            <button
                              type="button"
                              onClick={() => selectChapter(ch.number)}
                              className="font-prose text-left hover:text-[#1E3A8A] dark:hover:text-sky-300 hover:underline cursor-pointer"
                            >
                              Chapter {ch.number}: {ch.title}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 font-sans text-xs text-stone-500 dark:text-stone-400">
                            {ch.status === 'new' ? 'New Chapter' : 'Expanded'}
                          </td>
                          <td className="py-2.5 px-4 font-data text-right text-stone-500 dark:text-stone-400">
                            {ch.originalWordCount > 0 ? ch.originalWordCount.toLocaleString() : '0'}
                          </td>
                          <td className="py-2.5 px-4 font-data text-right text-[#1C1917] dark:text-[#F5F2EB]">
                            {ch.wordCount.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 font-data text-right text-stone-600 dark:text-stone-300">
                            +{(ch.wordCount - ch.originalWordCount).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {viewMode === 'search' && (
          <section className="max-w-3xl mx-auto space-y-8">
            <div className="pb-6 border-b border-[#E5DFD5] dark:border-[#2C2925]">
              <h2 className="font-display text-3xl font-semibold text-[#1C1917] dark:text-[#F5F2EB]">
                Search Manuscript
              </h2>
              <p className="font-prose text-base text-stone-600 dark:text-stone-300 mt-2">
                Search across all 15 chapters and {TOTAL_EXPANDED_WORDS.toLocaleString()} words for
                characters, scenes, jokes, or specific passages.
              </p>

              <div className="mt-5 relative">
                <Search
                  className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Try searching for Abernathy, Chronos-Bane, Judge Syntax, Noth, or banana..."
                  className="w-full pl-10 pr-4 py-3 text-sm font-sans rounded-md border border-[#D6CEBE] dark:border-[#3A352E] bg-[#FBF9F5] dark:bg-[#191714] text-[#1C1917] dark:text-[#F5F2EB] placeholder:text-stone-400 focus:outline-none focus:border-[#1E3A8A] dark:focus:border-sky-400"
                />
              </div>
            </div>

            {searchQuery.trim().length < 2 ? (
              <div className="py-12 text-center font-prose text-stone-500 dark:text-stone-400">
                Enter at least two characters to search the full manuscript.
              </div>
            ) : searchResults.length === 0 ? (
              <div className="py-12 text-center font-prose text-stone-500 dark:text-stone-400">
                No passages matched &ldquo;{searchQuery.trim()}&rdquo;.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="font-sans text-xs uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
                  Found in {searchResults.length}{' '}
                  {searchResults.length === 1 ? 'chapter' : 'chapters'}
                </div>
                {searchResults.map(({ chapter, part, matches, snippet }) => (
                  <button
                    key={chapter.number}
                    type="button"
                    onClick={() => selectChapter(chapter.number)}
                    className="w-full text-left border border-[#E5DFD5] dark:border-[#2C2925] bg-[#F6F2EA]/60 dark:bg-[#191714] hover:border-[#1E3A8A] dark:hover:border-sky-400 rounded-md p-5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div className="font-sans text-xs uppercase tracking-[0.14em] text-[#1E3A8A] dark:text-sky-300 font-semibold">
                        Part {part.roman} · Chapter {chapter.number}
                      </div>
                      <div className="font-data text-xs text-stone-500 dark:text-stone-400">
                        {matches} {matches === 1 ? 'match' : 'matches'}
                      </div>
                    </div>
                    <div className="font-display text-xl font-semibold text-[#1C1917] dark:text-[#F5F2EB] mt-1">
                      {chapter.title}
                    </div>
                    <p className="font-prose text-sm text-stone-600 dark:text-stone-300 mt-2 leading-relaxed">
                      {snippet}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-16 border-t border-[#E5DFD5] dark:border-[#2C2925] py-8">
        <div className="max-w-[1380px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-sans text-stone-500 dark:text-stone-400">
          <div>
            The Joke of Gods · Expanded Edition by Walusimbi Leon ·{' '}
            <span className="font-data">{TOTAL_EXPANDED_WORDS.toLocaleString()} words</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadManuscript}
            className="hover:text-[#1E3A8A] dark:hover:text-sky-300 underline underline-offset-4 cursor-pointer"
          >
            Export Complete Text File (.TXT)
          </button>
        </div>
      </footer>
    </div>
  );
}
