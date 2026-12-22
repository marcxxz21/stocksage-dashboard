"use client";

import { Fragment, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";

import { Sparkline } from "@/components/sparkline";
import { Button } from "@/components/ui/button";
import { currency, percent, toneText } from "@/lib/format";
import type { ReturnPeriod, WatchlistQuote } from "@/lib/stocksage-types";
import { cn } from "@/lib/utils";

const popularTickers = ["NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "META", "TSLA", "AMD", "SPY", "QQQ"];

export type Quotes = Record<string, WatchlistQuote>;

export function WatchlistRail({
  watchlist,
  quotes,
  current,
  onChoose,
  onEdit,
}: {
  watchlist: string[];
  quotes: Quotes;
  current: string | null;
  onChoose: (ticker: string) => void;
  onEdit: () => void;
}) {
  return (
    <aside aria-label="Watchlist" className="sticky top-[5.8125rem] hidden h-[calc(100dvh-5.8125rem)] overflow-y-auto border-r border-border py-4 [scrollbar-width:thin] lg:block">
      <div className="flex items-baseline justify-between px-5">
        <h2 className="text-sm font-semibold">Watchlist</h2>
        <button type="button" onClick={onEdit} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Edit
        </button>
      </div>
      <ul className="mt-2">
        {watchlist.map((ticker) => {
          const quote = quotes[ticker];
          return (
            <li key={ticker}>
              <button
                type="button"
                onClick={() => onChoose(ticker)}
                aria-current={ticker === current ? "true" : undefined}
                className={cn(
                  "grid w-full grid-cols-[minmax(0,1fr)_3.5rem_4.75rem] items-center gap-x-3 px-5 py-1.5 text-left text-sm leading-5 tabular-nums transition-colors hover:bg-card",
                  ticker === current && "bg-muted hover:bg-muted",
                )}
              >
                <span className="min-w-0">
                  <span className="block font-medium">{ticker}</span>
                  <span className="block truncate text-xs text-muted-foreground">{quote?.name}</span>
                </span>
                {quote ? <Sparkline values={quote.trend} className="w-full" /> : <span />}
                <span className="text-right">
                  <span className="block">{quote ? currency(quote.price) : null}</span>
                  <span className={cn("block text-xs", quote && toneText(quote.changePct))}>{quote ? percent(quote.changePct) : null}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {watchlist.length === 0 ? <p className="mt-3 px-5 text-sm leading-6 text-muted-foreground">Open a stock and choose Watch to keep it here.</p> : null}
      <div className="mt-5 border-t border-border px-5 pt-4">
        <h2 className="text-sm font-semibold">Popular</h2>
        <TickerLinks tickers={popularTickers.filter((ticker) => !watchlist.includes(ticker))} onChoose={onChoose} className="mt-2" />
      </div>
    </aside>
  );
}

const periods: ReturnPeriod[] = ["1W", "1M", "3M", "6M", "1Y"];
type SortKey = "ticker" | "price" | "1D" | ReturnPeriod;

function sortValue(quote: WatchlistQuote | undefined, key: SortKey) {
  if (!quote || key === "ticker") {
    return null;
  }
  return key === "price" ? quote.price : key === "1D" ? quote.changePct : quote.returns[key];
}

export function WatchlistPage({
  watchlist,
  quotes,
  recent,
  onChoose,
  onRemove,
}: {
  watchlist: string[];
  quotes: Quotes;
  recent: string[];
  onChoose: (ticker: string) => void;
  onRemove: (ticker: string) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean } | null>(null);
  const rows = sort
    ? [...watchlist].sort((a, b) => {
        const direction = sort.descending ? -1 : 1;
        if (sort.key === "ticker") {
          return a.localeCompare(b) * direction;
        }
        const [left, right] = [sortValue(quotes[a], sort.key), sortValue(quotes[b], sort.key)];
        // Stocks without a number stay at the bottom either way.
        return left === null ? (right === null ? 0 : 1) : right === null ? -1 : (left - right) * direction;
      })
    : watchlist;

  function heading(key: SortKey, label: string, className?: string) {
    const active = sort?.key === key;
    const Arrow = sort?.descending ? ArrowDown : ArrowUp;
    return (
      <th scope="col" aria-sort={active ? (sort.descending ? "descending" : "ascending") : undefined} className={cn("px-3 font-normal first:pl-0", className)}>
        <button
          type="button"
          onClick={() => setSort({ key, descending: active ? !sort.descending : key !== "ticker" })}
          className={cn("inline-flex min-h-11 items-center gap-1 whitespace-nowrap hover:text-foreground md:min-h-9", active && "text-foreground")}
        >
          {label}
          {active ? <Arrow className="size-3" aria-hidden="true" /> : null}
        </button>
      </th>
    );
  }

  return (
    <div className="px-4 py-6 sm:px-6">
      <h1 className="text-xl font-semibold">Watchlist</h1>
      {watchlist.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Your watchlist is empty. Open a stock and choose Watch to keep it here.</p>
      ) : (
        <table className="mt-3 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              {heading("ticker", "Stock", "w-full text-left lg:w-1/3")}
              <th scope="col" className="hidden px-3 text-left font-normal sm:table-cell lg:hidden xl:table-cell">1 month</th>
              {heading("price", "Close", "text-right")}
              {heading("1D", "1D", "text-right")}
              {periods.map((period) => (
                <Fragment key={period}>{heading(period, period, "hidden text-right lg:table-cell")}</Fragment>
              ))}
              <th scope="col" className="w-11">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((ticker) => {
              const quote = quotes[ticker];
              return (
                <tr key={ticker} className="border-b border-border transition-colors hover:bg-card">
                  <th scope="row" className="max-w-0 text-left font-normal">
                    <button type="button" onClick={() => onChoose(ticker)} className="group block w-full py-2.5 text-left">
                      <span className="block font-medium underline-offset-4 group-hover:underline">{ticker}</span>
                      <span className="block truncate text-xs text-muted-foreground">{quote?.name}</span>
                    </button>
                  </th>
                  <td className="hidden px-3 sm:table-cell lg:hidden xl:table-cell">{quote ? <Sparkline values={quote.trend} className="w-24" /> : null}</td>
                  <td className="px-3 text-right">{quote ? currency(quote.price) : <span className="text-muted-foreground">No price</span>}</td>
                  <td className={cn("px-3 text-right", quote && toneText(quote.changePct))}>{quote ? percent(quote.changePct) : null}</td>
                  {periods.map((period) => {
                    const value = quote?.returns[period] ?? null;
                    return (
                      <td key={period} className={cn("hidden px-3 text-right lg:table-cell", value === null ? "text-muted-foreground" : toneText(value))}>
                        {value === null ? (quote ? "N/A" : null) : percent(value, 1)}
                      </td>
                    );
                  })}
                  <td className="text-right">
                    <Button type="button" variant="ghost" size="icon" className="size-11 text-muted-foreground md:size-9" onClick={() => onRemove(ticker)} aria-label={`Remove ${ticker} from watchlist`}>
                      <X />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {recent.length ? (
        <section className="mt-8">
          <h2 className="text-sm font-semibold">Recently viewed</h2>
          <TickerLinks tickers={recent} onChoose={onChoose} className="mt-1" />
        </section>
      ) : null}
      <section className="mt-6 lg:hidden">
        <h2 className="text-sm font-semibold">Popular</h2>
        <TickerLinks tickers={popularTickers} onChoose={onChoose} className="mt-1" />
      </section>
    </div>
  );
}

export function TickerLinks({ tickers, onChoose, className }: { tickers: string[]; onChoose: (ticker: string) => void; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-4", className)}>
      {tickers.map((ticker) => (
        <button
          key={ticker}
          type="button"
          onClick={() => onChoose(ticker)}
          className="min-h-11 min-w-11 text-left text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline md:min-h-8"
        >
          {ticker}
        </button>
      ))}
    </div>
  );
}
