"use client";

import { FormEvent, MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { Bell, Loader2, RefreshCw, Search, Settings, Star } from "lucide-react";

import { Logo } from "@/components/logo";
import { BENCHMARK, indexSymbols, MarketStrip } from "@/components/market-strip";
import { Company, Forecast, News, Notice, Overview, type Plan } from "@/components/stock-views";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { type Quotes, WatchlistPage, WatchlistRail } from "@/components/watchlist";
import { compactNumber, currency, dateTime, normalizeTicker, percent, signedCurrency, toneText } from "@/lib/format";
import type { AnalyzeRequest, StockSageAnalysis, Timeframe, WatchlistQuote } from "@/lib/stocksage-types";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "stocksage:v1";
const MAX_WATCHLIST = 12;
/** A daily move this large, in percent, shows up under the bell. */
const BIG_MOVE = 2;

const stockViews = [
  { id: "overview", label: "Overview" },
  { id: "forecast", label: "Forecast" },
  { id: "news", label: "News" },
  { id: "profile", label: "Company" },
] as const;

type ViewId = (typeof stockViews)[number]["id"] | "watchlist" | "settings";
const viewIds: readonly string[] = [...stockViews.map((view) => view.id), "watchlist", "settings"];

type AnalysisError = { title: string; message: string };

type PersistedState = Plan & {
  displayName: string;
  timeframe: Timeframe;
  watchlist: string[];
  recent: string[];
};

const defaults: PersistedState = {
  displayName: "",
  capital: 1000,
  targetPct: 15,
  lossPct: 5,
  timeframe: "1m",
  watchlist: ["NVDA", "AAPL", "MSFT", "SPY"],
  recent: [],
};
const DEFAULT_TICKER = "NVDA";

function readLocation() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view") ?? "";
  return {
    ticker: normalizeTicker(params.get("ticker") ?? ""),
    view: (viewIds.includes(view) ? view : "overview") as ViewId,
  };
}

function hrefFor(view: ViewId, ticker: string | null) {
  const params = new URLSearchParams();
  if (ticker) {
    params.set("ticker", ticker);
  }
  if (view !== "overview") {
    params.set("view", view);
  }
  return `/?${params}`;
}

export function StockSageDashboard() {
  const [view, setView] = useState<ViewId>("overview");
  const [displayName, setDisplayName] = useState(defaults.displayName);
  const [plan, setPlan] = useState<Plan>({ capital: defaults.capital, targetPct: defaults.targetPct, lossPct: defaults.lossPct });
  const [timeframe, setTimeframe] = useState<Timeframe>(defaults.timeframe);
  const [watchlist, setWatchlist] = useState(defaults.watchlist);
  const [recent, setRecent] = useState(defaults.recent);
  const [quotes, setQuotes] = useState<Quotes>({});
  const [analysis, setAnalysis] = useState<StockSageAnalysis | null>(null);
  const [pendingTicker, setPendingTicker] = useState<string | null>(DEFAULT_TICKER);
  const [error, setError] = useState<AnalysisError | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const latestRequest = useRef({ id: 0, ticker: "" });

  const runAnalysis = useCallback(async (ticker: string, horizon: Timeframe) => {
    const id = latestRequest.current.id + 1;
    latestRequest.current = { id, ticker };
    setPendingTicker(ticker);
    setError(null);

    // The plan is worked out in the browser, so the API only needs valid placeholders for it.
    const request: AnalyzeRequest = {
      ticker,
      timeframe: horizon,
      capital: defaults.capital,
      targetPct: defaults.targetPct,
      lossPct: defaults.lossPct,
    };
    let result: StockSageAnalysis | null = null;
    let failure: AnalysisError | null = null;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const payload = await response.json();
      if (response.ok) {
        result = payload as StockSageAnalysis;
      } else {
        failure =
          response.status === 404
            ? { title: `No stock found for ${ticker}`, message: "Check the ticker symbol and try again." }
            : {
                title: `Couldn't load ${ticker}`,
                message: typeof payload.error === "string" ? payload.error : "Something went wrong. Try again.",
              };
      }
    } catch {
      failure = { title: `Couldn't load ${ticker}`, message: "Check your connection and try again." };
    }

    // A newer request has started, so this answer is out of date.
    if (id !== latestRequest.current.id) {
      return;
    }
    if (result) {
      setAnalysis(result);
      setRecent((items) => [ticker, ...items.filter((item) => item !== ticker)].slice(0, 6));
    }
    setError(failure);
    setPendingTicker(null);
  }, []);

  const loadQuotes = useCallback(async (symbols: string) => {
    if (!symbols) {
      return;
    }
    try {
      const response = await fetch(`/api/quotes?symbols=${encodeURIComponent(symbols)}`);
      const payload = (await response.json()) as { quotes: WatchlistQuote[] };
      setQuotes((known) => ({ ...known, ...Object.fromEntries(payload.quotes.map((quote) => [quote.ticker, quote])) }));
    } catch {
      // The list still works without prices; the next refresh tries again.
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const location = readLocation();
      let saved: Partial<PersistedState> = {};
      try {
        saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<PersistedState>;
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
      const horizon = saved.timeframe ?? defaults.timeframe;
      setView(location.view);
      setDisplayName(saved.displayName ?? defaults.displayName);
      setPlan({
        capital: saved.capital || defaults.capital,
        targetPct: saved.targetPct || defaults.targetPct,
        lossPct: saved.lossPct || defaults.lossPct,
      });
      setTimeframe(horizon);
      setWatchlist(saved.watchlist ?? defaults.watchlist);
      setRecent(saved.recent ?? defaults.recent);
      setHydrated(true);
      void runAnalysis(location.ticker || saved.recent?.[0] || DEFAULT_TICKER, horizon);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [runAnalysis]);

  useEffect(() => {
    if (hydrated) {
      const payload: PersistedState = { displayName, ...plan, timeframe, watchlist, recent };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  }, [displayName, hydrated, plan, recent, timeframe, watchlist]);

  const quoteSymbols = [...new Set([...indexSymbols, ...watchlist, ...(analysis ? [analysis.ticker] : [])])].join(",");
  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const frame = window.requestAnimationFrame(() => void loadQuotes(quoteSymbols));
    return () => window.cancelAnimationFrame(frame);
  }, [hydrated, loadQuotes, quoteSymbols]);

  useEffect(() => {
    function followHistory() {
      const location = readLocation();
      setView(location.view);
      if (location.ticker && location.ticker !== latestRequest.current.ticker) {
        void runAnalysis(location.ticker, timeframe);
      }
    }
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, [runAnalysis, timeframe]);

  const loading = pendingTicker !== null;
  // Refreshing the same ticker keeps its numbers up; switching tickers never shows the old ones.
  const shown = analysis && (pendingTicker === null || pendingTicker === analysis.ticker) ? analysis : null;
  const currentTicker = pendingTicker ?? analysis?.ticker ?? null;
  const isStockView = view !== "watchlist" && view !== "settings";
  const watched = shown !== null && watchlist.includes(shown.ticker);

  function openView(next: ViewId, ticker = currentTicker) {
    window.history.pushState(null, "", hrefFor(next, ticker));
    setView(next);
    window.scrollTo(0, 0);
  }

  function chooseTicker(symbol: string) {
    const ticker = normalizeTicker(symbol);
    if (ticker) {
      openView(isStockView ? view : "overview", ticker);
      void runAnalysis(ticker, timeframe);
    }
  }

  function toggleWatched(ticker: string) {
    setWatchlist((items) =>
      items.includes(ticker) ? items.filter((item) => item !== ticker) : [ticker, ...items].slice(0, MAX_WATCHLIST),
    );
  }

  return (
    <div className="min-h-dvh" data-testid="stock-dashboard">
      <TopBar
        view={view}
        quotes={quotes}
        currentTicker={currentTicker}
        displayName={displayName}
        bigMoves={watchlist.flatMap((ticker) => (Math.abs(quotes[ticker]?.changePct ?? 0) >= BIG_MOVE ? [quotes[ticker]] : []))}
        onOpenView={openView}
        onChooseTicker={chooseTicker}
      />

      <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <WatchlistRail
          watchlist={watchlist}
          quotes={quotes}
          current={isStockView ? currentTicker : null}
          onChoose={chooseTicker}
          onEdit={() => openView("watchlist")}
        />

        <main className="w-full min-w-0">
          {error && isStockView ? (
            <div role="alert" className="border-b border-border bg-loss/15 px-4 py-3 sm:px-6">
              <p className="font-medium">{error.title}</p>
              <p className="mt-0.5 text-sm">{error.message}</p>
            </div>
          ) : null}

          {isStockView && shown ? (
            <>
              <StockHeader
                analysis={shown}
                watched={watched}
                loading={loading}
                onToggleWatched={() => toggleWatched(shown.ticker)}
                onRefresh={() => {
                  void runAnalysis(shown.ticker, timeframe);
                  void loadQuotes(quoteSymbols);
                }}
              />
              <nav aria-label={shown.profile.name} className="flex gap-4 border-b border-border px-4 sm:px-6">
                {stockViews.map((item) => (
                  <ViewLink
                    key={item.id}
                    view={item.id}
                    ticker={shown.ticker}
                    active={view === item.id}
                    onOpen={openView}
                    className={cn(
                      "-mb-px flex min-h-11 items-center border-b-2 border-transparent text-sm text-muted-foreground transition-colors sm:mr-2 lg:min-h-10 hover:text-foreground",
                      view === item.id && "border-foreground text-foreground",
                    )}
                  >
                    {item.label}
                  </ViewLink>
                ))}
              </nav>

              {view === "overview" ? (
                <Overview
                  analysis={shown}
                  quote={quotes[shown.ticker]}
                  benchmark={quotes[BENCHMARK]}
                  newsLink={
                    <ViewLink view="news" ticker={shown.ticker} active={false} onOpen={openView} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                      All news
                    </ViewLink>
                  }
                  plan={plan}
                  onPlanChange={(change) => setPlan((current) => ({ ...current, ...change }))}
                  timeframe={timeframe}
                  onTimeframeChange={(next) => {
                    setTimeframe(next);
                    void runAnalysis(shown.ticker, next);
                  }}
                />
              ) : null}
              {view === "forecast" ? <Forecast analysis={shown} /> : null}
              {view === "news" ? <News analysis={shown} /> : null}
              {view === "profile" ? <Company analysis={shown} /> : null}
            </>
          ) : null}

          {isStockView && !shown && loading ? <StockLoading ticker={pendingTicker} /> : null}
          {isStockView && !shown && !loading ? (
            <Notice title="No stock open">Search for a ticker above, or pick one from your watchlist.</Notice>
          ) : null}

          {view === "watchlist" ? (
            <WatchlistPage watchlist={watchlist} quotes={quotes} recent={recent} onChoose={chooseTicker} onRemove={toggleWatched} />
          ) : null}
          {view === "settings" && hydrated ? <SettingsPage displayName={displayName} onSave={setDisplayName} /> : null}

          <footer className="px-4 py-5 text-xs text-muted-foreground sm:px-6">
            Daily prices from Yahoo Finance. For research only, not financial advice.
          </footer>
        </main>
      </div>
    </div>
  );
}

function ViewLink({
  view,
  ticker,
  active,
  onOpen,
  ...props
}: Omit<React.ComponentProps<"a">, "href" | "onClick"> & {
  view: ViewId;
  ticker: string | null;
  active: boolean;
  onOpen: (view: ViewId) => void;
}) {
  function open(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onOpen(view);
  }

  return <a href={hrefFor(view, ticker)} onClick={open} aria-current={active ? "page" : undefined} {...props} />;
}

function TopBar({
  view,
  quotes,
  currentTicker,
  displayName,
  bigMoves,
  onOpenView,
  onChooseTicker,
}: {
  view: ViewId;
  quotes: Quotes;
  currentTicker: string | null;
  displayName: string;
  bigMoves: WatchlistQuote[];
  onOpenView: (view: ViewId) => void;
  onChooseTicker: (ticker: string) => void;
}) {
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(event: globalThis.KeyboardEvent) {
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]");
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (normalizeTicker(query)) {
      onChooseTicker(query);
      setQuery("");
    }
  }

  return (
    <header className="z-30 border-b border-border bg-background lg:sticky lg:top-0">
      <div className="flex flex-wrap items-center gap-x-1 px-4 py-2 sm:px-6 lg:h-14 lg:flex-nowrap lg:gap-x-0 lg:py-0 lg:pr-6 lg:pl-0">
        <ViewLink view="overview" ticker={currentTicker} active={false} onOpen={onOpenView} className="flex min-h-11 items-center gap-2 text-base font-semibold lg:w-68 lg:px-5">
          <Logo className="size-8" />
          StockSage
        </ViewLink>

        <form onSubmit={submitSearch} role="search" className="order-last mt-1 mb-1 flex w-full gap-2 lg:order-none lg:my-0 lg:w-[26rem] lg:pl-6">
          <div className="relative flex-1">
          <Input
            ref={searchInput}
            aria-keyshortcuts="/"
            value={query}
            onChange={(event) => setQuery(event.target.value.toUpperCase())}
            placeholder="Ticker, like AAPL"
            aria-label="Ticker symbol"
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="peer h-11 md:h-9"
          />
          <kbd aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded-sm border border-border px-1.5 font-sans text-xs leading-5 text-muted-foreground peer-focus:hidden lg:block">
            /
          </kbd>
          </div>
          <Button type="submit" variant="outline" className="h-11 px-3 md:h-9">
            <Search />
            Search
          </Button>
        </form>

        <div className="ml-auto flex items-center sm:gap-1">
          <ViewLink
            view="watchlist"
            ticker={currentTicker}
            active={view === "watchlist"}
            onOpen={onOpenView}
            className="flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:underline aria-[current=page]:underline lg:hidden"
          >
            Watchlist
          </ViewLink>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative size-11 md:size-9"
                aria-label={bigMoves.length ? `Big moves in your watchlist: ${bigMoves.length}` : "Big moves in your watchlist"}
              >
                <Bell />
                {bigMoves.length ? <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-foreground ring-2 ring-background md:top-1.5 md:right-1.5" /> : null}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 p-1">
              <DropdownMenuLabel className="px-3 pt-2 pb-1">Watchlist moves of {BIG_MOVE}% or more</DropdownMenuLabel>
              {bigMoves.length ? (
                bigMoves.map((quote) => (
                  <DropdownMenuItem key={quote.ticker} onSelect={() => onChooseTicker(quote.ticker)} className="min-h-11 justify-between px-3 tabular-nums md:min-h-9">
                    <span className="font-medium">{quote.ticker}</span>
                    <span>
                      {currency(quote.price)} <span className={cn("ml-2", toneText(quote.changePct))}>{percent(quote.changePct)}</span>
                    </span>
                  </DropdownMenuItem>
                ))
              ) : (
                <p className="px-3 pt-1 pb-3 text-sm text-muted-foreground">Nothing in the latest trading day.</p>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <ViewLink
            view="settings"
            ticker={currentTicker}
            active={view === "settings"}
            onOpen={onOpenView}
            aria-label="Settings"
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-sm hover:bg-muted aria-[current=page]:bg-muted md:min-h-9 md:min-w-9"
          >
            {displayName ? <span className="hidden max-w-40 truncate sm:inline">Hi, {displayName.split(/\s+/)[0]}</span> : null}
            <Settings className="size-4" />
          </ViewLink>
        </div>
      </div>
      <MarketStrip quotes={quotes} />
    </header>
  );
}

function StockHeader({
  analysis,
  watched,
  loading,
  onToggleWatched,
  onRefresh,
}: {
  analysis: StockSageAnalysis;
  watched: boolean;
  loading: boolean;
  onToggleWatched: () => void;
  onRefresh: () => void;
}) {
  const { quote, profile, ticker } = analysis;
  const today = analysis.chart[analysis.chart.length - 1];

  return (
    <div className="flex flex-wrap items-start gap-x-8 gap-y-4 px-4 pt-5 pb-3 sm:px-6">
      <div className="min-w-0">
        <h1 className="text-sm font-medium">
          {profile.name} <span className="text-muted-foreground">{ticker}</span>
        </h1>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3 tabular-nums">
          <span className="text-3xl font-semibold tracking-tight">{currency(quote.price)}</span>
          <span className={cn("text-base", toneText(quote.change))}>
            {signedCurrency(quote.change)} ({percent(quote.changePct)})
          </span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">Since the previous close. Updated {dateTime(analysis.generatedAt)}.</p>
      </div>

      <dl className="order-last grid w-full grid-cols-2 gap-x-8 gap-y-3 text-sm tabular-nums sm:grid-cols-4 2xl:order-none 2xl:w-auto 2xl:flex-1 2xl:grid-cols-[repeat(4,minmax(0,11rem))]">
        {today ? <RangeStat label="Day range" low={today.low} high={today.high} value={quote.price} /> : null}
        {profile.fiftyTwoWeekLow !== null && profile.fiftyTwoWeekHigh !== null ? (
          <RangeStat label="52-week range" low={profile.fiftyTwoWeekLow} high={profile.fiftyTwoWeekHigh} value={quote.price} />
        ) : null}
        {today ? <Stat label="Volume">{compactNumber(today.volume)}</Stat> : null}
        {profile.averageVolume !== null ? <Stat label="Average volume">{compactNumber(profile.averageVolume)}</Stat> : null}
      </dl>

      <div className="flex gap-2 sm:ml-auto">
        <Button type="button" variant="outline" className="h-11 px-3 md:h-9" aria-pressed={watched} onClick={onToggleWatched}>
          <Star className={cn(watched && "fill-current")} />
          {watched ? "Watching" : "Watch"}
        </Button>
        <Button type="button" variant="outline" className="h-11 px-3 md:h-9" onClick={onRefresh} disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          Refresh
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

/** Where the price sits between the low and the high. */
function RangeStat({ label, low, high, value }: { label: string; low: number; high: number; value: number }) {
  const position = high > low ? Math.max(0, Math.min(100, ((value - low) / (high - low)) * 100)) : 50;
  return (
    <Stat label={label}>
      <span className="flex justify-between gap-2">
        <span>{low.toFixed(2)}</span>
        <span>{high.toFixed(2)}</span>
      </span>
      <span aria-hidden="true" className="relative mt-1.5 block h-1 rounded-full bg-track">
        <span className="absolute top-1/2 h-3 w-1 -translate-1/2 rounded-full bg-foreground ring-2 ring-background" style={{ left: `${position}%` }} />
      </span>
    </Stat>
  );
}

function StockLoading({ ticker }: { ticker: string | null }) {
  return (
    <div role="status" className="px-4 py-5 sm:px-6">
      <p className="text-lg text-muted-foreground">Loading {ticker}</p>
      <Skeleton className="mt-2 h-10 w-64 max-w-full" />
      <Skeleton className="mt-20 h-[26rem] w-full" />
    </div>
  );
}

function SettingsPage({ displayName, onSave }: { displayName: string; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState(displayName);
  const saved = draft.trim() === displayName;

  return (
    <div className="max-w-lg px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold">Settings</h1>
      <form
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(draft.trim());
        }}
      >
        <label className="block text-sm">
          Your name
          <Input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={48} autoComplete="given-name" className="mt-1.5 h-11 md:h-9" />
        </label>
        <div className="mt-3 flex items-center gap-3">
          <Button type="submit" className="h-11 px-4 md:h-9" disabled={saved}>
            Save name
          </Button>
          <span role="status" className="text-sm text-muted-foreground">
            {saved && displayName ? "Saved" : null}
          </span>
        </div>
      </form>
      <p className="mt-8 text-sm leading-6 text-muted-foreground">
        Your name, watchlist and trade plan are saved in this browser only. Plan changes save as you make them.
      </p>
    </div>
  );
}
