import { Sparkline } from "@/components/sparkline";
import type { Quotes } from "@/components/watchlist";
import { percent, plainNumber, toneText } from "@/lib/format";

export const BENCHMARK = "^GSPC";

const indices = [
  { symbol: BENCHMARK, label: "S&P 500" },
  { symbol: "^IXIC", label: "Nasdaq" },
  { symbol: "^DJI", label: "Dow Jones" },
  { symbol: "^RUT", label: "Russell 2000" },
  { symbol: "^VIX", label: "VIX" },
];
export const indexSymbols = indices.map((index) => index.symbol);

export function MarketStrip({ quotes }: { quotes: Quotes }) {
  return (
    <section aria-label="Market indices" tabIndex={0} className="overflow-x-auto border-t border-border [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
      <ul className="flex h-9 min-w-max items-stretch text-xs tabular-nums">
        {indices.map(({ symbol, label }) => {
          const quote = quotes[symbol];
          return (
            <li key={symbol} className="flex min-w-max flex-1 items-center gap-2.5 border-r border-border px-4 last:border-r-0 lg:px-5">
              <span className="whitespace-nowrap text-muted-foreground">{label}</span>
              {quote ? (
                <>
                  <span className="font-medium">{plainNumber(quote.price)}</span>
                  <span className={toneText(quote.changePct)}>{percent(quote.changePct)}</span>
                  <Sparkline values={quote.trend} className="ml-auto hidden h-4 w-12 2xl:block" />
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
