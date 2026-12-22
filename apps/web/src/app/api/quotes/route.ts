import { NextRequest, NextResponse } from "next/server";
import type { WatchlistQuote } from "@/lib/stocksage-types";

export const runtime = "nodejs";

const MAX_SYMBOLS = 20;
const SYMBOL = /^[A-Z0-9.^=-]{1,12}$/;

type ChartResponse = {
  chart?: {
    result?: Array<{
      meta?: { longName?: string; shortName?: string };
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }>;
  };
};

async function fetchQuote(ticker: string): Promise<WatchlistQuote | null> {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1y&interval=1d`,
      { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 StockSage/1.0" }, next: { revalidate: 60 } },
    );
    if (!response.ok) {
      return null;
    }
    const result = ((await response.json()) as ChartResponse).chart?.result?.[0];
    const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter((close): close is number => typeof close === "number");
    const price = closes.at(-1);
    const previous = closes.at(-2);
    if (!price || !previous) {
      return null;
    }
    const change = (from: number | undefined) => (from ? (price / from - 1) * 100 : null);
    return {
      ticker,
      name: result?.meta?.longName || result?.meta?.shortName || ticker,
      price,
      changePct: (price / previous - 1) * 100,
      // Trading days back from the latest close: 5 a week, about 21 a month.
      returns: {
        "1W": change(closes.at(-6)),
        "1M": change(closes.at(-22)),
        "3M": change(closes.at(-64)),
        "6M": change(closes.at(-127)),
        "1Y": closes.length > 240 ? change(closes[0]) : null,
      },
      trend: closes.slice(-22),
    };
  } catch {
    return null;
  }
}

/** Latest daily close, returns and recent trend for each symbol. Symbols Yahoo can't price are left out. */
export async function GET(request: NextRequest) {
  const symbols = [...new Set((request.nextUrl.searchParams.get("symbols") ?? "").toUpperCase().split(","))]
    .filter((symbol) => SYMBOL.test(symbol))
    .slice(0, MAX_SYMBOLS);
  const quotes = await Promise.all(symbols.map(fetchQuote));

  return NextResponse.json(
    { quotes: quotes.filter((quote): quote is WatchlistQuote => quote !== null) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
