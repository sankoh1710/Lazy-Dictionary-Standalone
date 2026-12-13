import { useState, useEffect } from "react";
import { Search, ArrowRight, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toLazy } from "./lib/lazySpell";
import { SpellingSuggestion } from "./components/SpellingSuggestion";
import { lookupWord, dictionary, DictionaryEntry } from "./data/dictionary";

// Normalized edit distance: prioritize visually striking spelling changes.
function spellingDistance({ word, lazy }: DictionaryEntry): number {
  const a = word.toLowerCase();
  const b = lazy.toLowerCase();
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1,
        row[j - 1] + Number(a[i - 1] !== b[j - 1]));
    }
    row = next;
  }
  return row[b.length] / Math.max(a.length, b.length, 1);
}

// Sort a copy, leaving the underlying dictionary and lookup behavior intact.
const browseWords = dictionary
  .map((entry) => ({ entry, distance: spellingDistance(entry) }))
  .sort((a, b) => b.distance - a.distance)
  .map(({ entry }) => entry);

// Randomly sample n words from the dictionary
function sampleWords(n: number): string[] {
  const shuffled = [...dictionary].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n).map((e) => e.word);
}

interface SearchResult {
  entry: DictionaryEntry;
  isAlgorithmic: boolean;
}

function App() {
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  // Chips are intentionally client-only: they're random per load and not
  // meaningful SEO content, so we avoid a server/client hydration mismatch.
  const [chipWords, setChipWords] = useState<string[]>([]);
  useEffect(() => {
    setChipWords(sampleWords(10));
  }, []);

  const resolveResult = (word: string): SearchResult => {
    const entry = lookupWord(word);
    if (entry) {
      return { entry, isAlgorithmic: false };
    }
    const w = word.trim();
    return {
      entry: {
        word: w.toLowerCase(),
        lazy: toLazy(w),
        definition: "—",
        pronunciation: "—",
        partOfSpeech: "",
      },
      isAlgorithmic: true,
    };
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    setResult(resolveResult(query));
    setSearched(true);
  };

  const handleChipClick = (word: string) => {
    setQuery(word);
    setResult(resolveResult(word));
    setSearched(true);
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col font-sans selection:bg-primary/20 selection:text-primary-foreground">
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-24 flex flex-col gap-12 sm:gap-16">
        {/* Header */}
        <header className="flex flex-col items-center text-center gap-4 animate-in fade-in slide-in-from-top-4 duration-700">
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground">
            Lazy Dictionary
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground/70 font-medium">
            English words, spelled the way they sound.
          </p>
        </header>

        {/* Search */}
        <section className="w-full max-w-2xl mx-auto flex flex-col gap-6 animate-in fade-in duration-700 delay-150 fill-mode-both">
          <form onSubmit={handleSearch} className="relative group w-full">
            <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
              <Search className="h-6 w-6 text-muted-foreground/50 group-hover:text-primary/50 transition-colors" />
            </div>
            <Input
              className="w-full pl-14 pr-14 h-16 sm:h-20 text-lg sm:text-xl rounded-2xl border-2 border-border/60 bg-card shadow-sm hover:border-primary/40 focus-visible:ring-0 focus-visible:border-primary transition-all placeholder:text-muted-foreground/40 font-medium"
              aria-label="Look up a word"
              placeholder="Try a word…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearched(false);
              }}
            />
            <button
              type="submit"
              className="absolute inset-y-0 right-0 pr-5 flex items-center text-muted-foreground/50 hover:text-primary transition-colors cursor-pointer"
              aria-label="Search"
            >
              <ArrowRight className="h-6 w-6" />
            </button>
          </form>

          {/* Chips — client-only; empty during SSR to avoid hydration mismatch */}
          <div className="flex flex-wrap justify-center gap-2" suppressHydrationWarning>
            {chipWords.map((w) => (
              <button
                key={w}
                onClick={() => handleChipClick(w)}
                className="px-4 py-2 rounded-full bg-secondary/60 text-secondary-foreground text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-all duration-200 active:scale-95"
              >
                {w}
              </button>
            ))}
          </div>
        </section>

        {/* Result Area — full width of max-w-4xl, not constrained by max-w-2xl */}
        {searched && result && (
          <section className="w-full flex flex-col justify-center">
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-500 ease-out flex flex-col gap-3">
              {result.isAlgorithmic && (
                <div className="flex items-center gap-2 px-1">
                  <Wand2 className="h-4 w-4 text-muted-foreground/60" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60">
                    Auto-converted — not in hand-verified dictionary
                  </span>
                </div>
              )}
              <Card className={`border shadow-lg bg-card overflow-hidden rounded-2xl ${result.isAlgorithmic ? "border-dashed border-border/60" : "border-border/80"}`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/40">
                  <ResultField label="Standard" value={result.entry.word} />
                  <ResultField label="Lazy" value={result.entry.lazy} isLazy />
                  <ResultField
                    label="Meaning"
                    value={result.entry.definition}
                    isLong
                    isDim={result.isAlgorithmic}
                  />
                  <ResultField
                    label="Sounds like"
                    value={result.entry.pronunciation}
                    isDim={result.isAlgorithmic}
                  />
                </div>
              </Card>
            </div>
          </section>
        )}

        {/* Browse all words — rendered server-side so all 200+ entries are
            visible to Googlebot and other crawlers without JS interaction. */}
        <section
          id="browse"
          className="flex flex-col gap-6 animate-in fade-in duration-1000 delay-500 fill-mode-both"
        >
          <div className="flex items-center gap-3 ml-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Browse all words
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {browseWords.map((entry) => (
              <a
                key={entry.word}
                href={`/word/${encodeURIComponent(entry.word)}`}
                className="px-3 py-2.5 rounded-xl border border-border/40 bg-card hover:border-primary/40 hover:bg-secondary/20 transition-colors flex flex-col gap-0.5 group"
              >
                <span className="text-sm font-medium text-foreground group-hover:text-foreground">
                  {entry.word}
                </span>
                <span className="text-xs font-bold text-primary">
                  {entry.lazy}
                </span>
              </a>
            ))}
          </div>
        </section>
        {/* Visitors can suggest an alternative spelling. */}
        <SpellingSuggestion />
      </main>

      <footer className="w-full py-8 text-center text-sm font-medium text-muted-foreground/60 border-t border-border/40">
        An experiment in readable spelling.
      </footer>
    </div>
  );
}

function ResultField({
  label,
  value,
  isLazy,
  isLong,
  isDim,
}: {
  label: string;
  value: string;
  isLazy?: boolean;
  isLong?: boolean;
  isDim?: boolean;
}) {
  return (
    <div className="p-5 sm:p-6 flex flex-col gap-2 min-w-0">
      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
        {label}
      </span>
      <span
        className={`
        break-words min-w-0 w-full
        ${isLazy ? "text-2xl sm:text-3xl text-primary font-bold tracking-tight" : ""}
        ${isLong ? "text-sm sm:text-base leading-snug font-normal" : ""}
        ${!isLazy && !isLong ? "text-lg sm:text-xl font-medium" : ""}
        ${isDim ? "text-muted-foreground/50" : isLong ? "text-foreground/80" : "text-foreground"}
      `}
      >
        {value}
      </span>
    </div>
  );
}


export default App;

