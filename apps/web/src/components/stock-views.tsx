"use client";

import { ReactNode } from "react";

import { PriceChart } from "@/components/price-chart";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { compactNumber, currency, dateTime, percent, signedCurrency, toneText, tradingDay } from "@/lib/format";
import type { ReturnPeriod, StockSageAnalysis, Timeframe, WatchlistQuote } from "@/lib/stocksage-types";
import { cn } from "@/lib/utils";

export type Plan = { capital: number; targetPct: number; lossPct: number };

const signalText = { positive: "text-gain", warning: "text-caution", negative: "text-loss" } as const;

const panel = "bg-background px-4 py-4 sm:px-6";
const panelTitle = "text-sm font-semibold";

export function Overview({
  analysis,
  quote,
  benchmark,
  newsLink,
  plan,
  onPlanChange,
  timeframe,
  onTimeframeChange,
}: {
  analysis: StockSageAnalysis;
  quote: WatchlistQuote | undefined;
  benchmark: WatchlistQuote | undefined;
  newsLink: ReactNode;
  plan: Plan;
  onPlanChange: (change: Partial<Plan>) => void;
  timeframe: Timeframe;
  onTimeframeChange: (value: Timeframe) => void;
}) {
  const price = analysis.quote.price;
  const levels = { target: price * (1 + plan.targetPct / 100), stop: price * (1 - plan.lossPct / 100) };

  // One-pixel gaps over a border-colored backdrop draw the lines between panels.
  return (
    <div className="grid gap-px border-b border-border bg-line xl:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label="Price chart" className={cn(panel, "min-w-0")}>
        <PriceChart key={analysis.ticker} analysis={analysis} plan={levels} />
      </section>
      <div className="grid gap-px md:grid-cols-2 xl:grid-cols-1 xl:grid-rows-[auto_1fr]">
        <Signal analysis={analysis} />
        <PlanCalculator
          price={price}
          plan={plan}
          levels={levels}
          onPlanChange={onPlanChange}
          timeframe={analysis.forecast ? timeframe : null}
          onTimeframeChange={onTimeframeChange}
        />
      </div>
      <div className="grid gap-px md:grid-cols-2 xl:col-span-2">
        <Performance ticker={analysis.ticker} quote={quote} benchmark={benchmark} />
        <section aria-labelledby="headlines-heading" className={panel}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="headlines-heading" className={panelTitle}>Latest news</h2>
            {analysis.news.length ? newsLink : null}
          </div>
          {analysis.news.length ? (
            <ul className="mt-2 divide-y divide-border text-sm">
              {analysis.news.slice(0, 5).map((item) => (
                <li key={item.url + item.title}>
                  <a href={item.url} target="_blank" rel="noreferrer" className="group block py-2">
                    <span className="line-clamp-2 underline-offset-4 group-hover:underline">{item.title}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {[item.publisher, dateTime(item.publishedAt)].filter(Boolean).join(", ")}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Yahoo Finance didn&apos;t return any stories.</p>
          )}
        </section>
      </div>
    </div>
  );
}

const performancePeriods: Array<[ReturnPeriod, string]> = [
  ["1W", "1 week"],
  ["1M", "1 month"],
  ["3M", "3 months"],
  ["6M", "6 months"],
  ["1Y", "1 year"],
];

function Performance({ ticker, quote, benchmark }: { ticker: string; quote: WatchlistQuote | undefined; benchmark: WatchlistQuote | undefined }) {
  const cell = (value: number | null | undefined) =>
    value === null || value === undefined ? <span className="text-muted-foreground">N/A</span> : <span className={toneText(value)}>{percent(value, 1)}</span>;

  return (
    <section aria-labelledby="performance-heading" className={panel}>
      <h2 id="performance-heading" className={panelTitle}>Performance against the S&amp;P 500</h2>
      {quote ? (
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th scope="col" className="py-2 text-left font-normal">Period</th>
              <th scope="col" className="py-2 text-right font-normal">{ticker}</th>
              <th scope="col" className="py-2 text-right font-normal">S&amp;P 500</th>
              <th scope="col" className="py-2 text-right font-normal">Difference</th>
            </tr>
          </thead>
          <tbody>
            {performancePeriods.map(([period, label]) => {
              const own = quote.returns[period];
              const market = benchmark?.returns[period] ?? null;
              return (
                <tr key={period} className="border-b border-border last:border-b-0">
                  <th scope="row" className="py-2.5 text-left font-normal text-muted-foreground">{label}</th>
                  <td className="py-2.5 text-right">{cell(own)}</td>
                  <td className="py-2.5 text-right">{cell(market)}</td>
                  <td className="py-2.5 text-right font-medium">{cell(own === null || market === null ? null : own - market)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Returns haven&apos;t loaded. Refresh to try again.</p>
      )}
    </section>
  );
}

function Signal({ analysis }: { analysis: StockSageAnalysis }) {
  const { signal, metrics, quote, forecast } = analysis;
  const isModel = signal.method === "model";

  return (
    <section aria-labelledby="signal-heading" className={panel}>
      <h2 id="signal-heading" className={panelTitle}>
        {isModel ? "Model signal" : "Rule-based signal"}
      </h2>
      <p className={cn("mt-2 text-xl font-semibold", signalText[signal.tone])}>{signal.recommendation}</p>
      <p className="mt-0.5 text-sm">
        {(signal.confidence * 100).toFixed(0)}% {signal.trend}
      </p>
      <div aria-hidden="true" className="mt-3">
        <div className="relative h-1 rounded-full bg-track">
          <span className="absolute inset-y-0 left-1/2 w-px bg-background" />
          <span className="absolute top-1/2 h-3.5 w-1 -translate-1/2 rounded-full bg-foreground ring-2 ring-background" style={{ left: `${signal.probability * 100}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>Bearish</span>
          <span>Bullish</span>
        </div>
      </div>
      <Rows
        className="mt-3"
        rows={[
          ["Daily move", <span key="move" className={toneText(quote.changePct)}>{percent(quote.changePct)}</span>],
          ["50-day average", metrics.maTrend === "bullish" ? "Price is above" : "Price is below"],
          ["RSI (14 days)", `${metrics.rsi.toFixed(0)}, ${metrics.momentum}`],
          ["Volatility, yearly", `${metrics.volatility.toFixed(0)}%`],
          ["Volume", metrics.volumeState === "spike" ? "Unusually high" : "Normal"],
          ...(forecast
            ? ([[`Forecast, ${forecast.label.toLowerCase()}`, `${currency(forecast.price)} (${percent(forecast.expectedReturnPct, 1)})`]] as Row[])
            : []),
        ]}
      />
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        {isModel
          ? "From the trained StockSage model."
          : "Scored from the first three rows. The trained model isn't connected."}
      </p>
    </section>
  );
}

function PlanCalculator({
  price,
  plan,
  levels,
  onPlanChange,
  timeframe,
  onTimeframeChange,
}: {
  price: number;
  plan: Plan;
  levels: { target: number; stop: number };
  onPlanChange: (change: Partial<Plan>) => void;
  /** Null hides the horizon, which only affects the forecast. */
  timeframe: Timeframe | null;
  onTimeframeChange: (value: Timeframe) => void;
}) {
  return (
    <section aria-labelledby="plan-heading" className={panel}>
      <h2 id="plan-heading" className={panelTitle}>
        Plan a trade
      </h2>

      <label className="mt-3 block text-sm">
        Amount in USD
        <Input
          type="number"
          inputMode="decimal"
          min={1}
          value={plan.capital || ""}
          onChange={(event) => onPlanChange({ capital: Math.max(0, Number(event.target.value)) })}
          className="mt-1.5 h-11 tabular-nums md:h-9"
        />
      </label>
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        Buys {(plan.capital / price).toLocaleString("en-US", { maximumFractionDigits: 2 })} shares at {currency(price)}
      </p>

      <PlanSlider
        label="Sell at a gain of"
        value={plan.targetPct}
        max={100}
        onChange={(targetPct) => onPlanChange({ targetPct })}
        price={levels.target}
        result={signedCurrency((plan.capital * plan.targetPct) / 100)}
        className="text-gain"
      />
      <PlanSlider
        label="Sell at a loss of"
        value={plan.lossPct}
        max={50}
        onChange={(lossPct) => onPlanChange({ lossPct })}
        price={levels.stop}
        result={signedCurrency((-plan.capital * plan.lossPct) / 100)}
        className="text-loss"
      />

      <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">
        You could gain <span className="text-foreground tabular-nums">{currency(plan.targetPct / plan.lossPct)}</span> for each $1 at risk.
      </p>

      {timeframe ? (
        <div className="mt-5 text-sm">
          <span id="horizon-label">Forecast length</span>
          <Select value={timeframe} onValueChange={(value) => onTimeframeChange(value as Timeframe)}>
            <SelectTrigger aria-labelledby="horizon-label" className="mt-1.5 w-full data-[size=default]:h-11 md:data-[size=default]:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1w">1 week</SelectItem>
              <SelectItem value="1m">1 month</SelectItem>
              <SelectItem value="3m">3 months</SelectItem>
              <SelectItem value="6m">6 months</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </section>
  );
}

function PlanSlider({
  label,
  value,
  max,
  onChange,
  price,
  result,
  className,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
  price: number;
  result: string;
  className: string;
}) {
  return (
    <div className="mt-4 text-sm tabular-nums">
      <div className="flex justify-between gap-4">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <Slider aria-label={`${label}, percent`} value={[value]} min={1} max={max} step={1} onValueChange={([next]) => onChange(next)} className="my-3" />
      <div className="flex justify-between gap-4 text-muted-foreground">
        <span>{currency(price)} a share</span>
        <span className={className}>{result}</span>
      </div>
    </div>
  );
}

export function Forecast({ analysis }: { analysis: StockSageAnalysis }) {
  const { forecast } = analysis;

  if (!forecast) {
    return <Notice title="No forecast available">Price forecasts need the trained model, which isn&apos;t connected.</Notice>;
  }

  // About six evenly spaced days, always including the last.
  const step = Math.max(1, Math.ceil(forecast.path.length / 6));
  const rows = forecast.path.filter((_, index) => (forecast.path.length - 1 - index) % step === 0);

  return (
    <div className="space-y-8 px-4 py-5 sm:px-6">
      <p className="max-w-prose leading-7">
        The model expects {analysis.ticker} at{" "}
        <strong className="font-semibold tabular-nums">{currency(forecast.price)}</strong> in {forecast.label.toLowerCase()}, a move of{" "}
        <span className={cn("tabular-nums", toneText(forecast.expectedReturnPct))}>{percent(forecast.expectedReturnPct)}</span>. In past tests it was off by{" "}
        {forecast.validationMape.toFixed(1)}% on average.
      </p>
      <PriceChart key={analysis.ticker} analysis={analysis} />
      <table className="w-full max-w-2xl text-sm tabular-nums">
        <thead className="text-muted-foreground">
          <tr className="border-b border-border">
            <th scope="col" className="py-2 text-left font-normal">Date</th>
            <th scope="col" className="py-2 text-right font-normal">Forecast</th>
            <th scope="col" className="py-2 text-right font-normal">Low</th>
            <th scope="col" className="py-2 text-right font-normal">High</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((point) => (
            <tr key={point.date} className="border-b border-border">
              <th scope="row" className="py-2.5 text-left font-normal">{tradingDay(point.date)}</th>
              <td className="py-2.5 text-right">{currency(point.price)}</td>
              <td className="py-2.5 text-right text-muted-foreground">{currency(point.lower)}</td>
              <td className="py-2.5 text-right text-muted-foreground">{currency(point.upper)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function News({ analysis }: { analysis: StockSageAnalysis }) {
  if (analysis.news.length === 0) {
    return <Notice title={`No recent news for ${analysis.ticker}`}>Yahoo Finance didn&apos;t return any stories.</Notice>;
  }

  return (
    <ul className="max-w-4xl divide-y divide-border px-4 py-5 sm:px-6">
      {analysis.news.map((item) => (
        <li key={item.url + item.title} className="py-5 first:pt-0">
          <a href={item.url} target="_blank" rel="noreferrer" className="group flex items-start justify-between gap-5">
            <span className="min-w-0">
              <span className="block text-base leading-6 font-medium text-pretty underline-offset-4 group-hover:underline">{item.title}</span>
              <span className="mt-1.5 block text-sm text-muted-foreground">
                {[item.publisher, dateTime(item.publishedAt)].filter(Boolean).join(", ")}
              </span>
            </span>
            {item.imageUrl ? (
              <span
                aria-hidden="true"
                className="h-16 w-24 shrink-0 rounded-sm bg-muted bg-cover bg-center"
                style={{ backgroundImage: `url("${encodeURI(item.imageUrl)}")` }}
              />
            ) : null}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Company({ analysis }: { analysis: StockSageAnalysis }) {
  const { profile } = analysis;
  const asPercent = (value: number | null) => (value === null ? null : `${(value * 100).toFixed(2)}%`);
  const all: Array<[string, string | null]> = [
    ["Market cap", profile.marketCapLabel],
    ["52-week high", profile.fiftyTwoWeekHigh === null ? null : currency(profile.fiftyTwoWeekHigh)],
    ["52-week low", profile.fiftyTwoWeekLow === null ? null : currency(profile.fiftyTwoWeekLow)],
    ["Average daily volume", profile.averageVolume === null ? null : compactNumber(profile.averageVolume)],
    ["Trailing P/E", profile.trailingPe?.toFixed(2) ?? null],
    ["Forward P/E", profile.forwardPe?.toFixed(2) ?? null],
    ["Price to book", profile.priceToBook?.toFixed(2) ?? null],
    ["Profit margin", asPercent(profile.profitMargin)],
    ["Return on equity", asPercent(profile.returnOnEquity)],
    ["Dividend yield", asPercent(profile.dividendYield)],
    ["Beta", profile.beta?.toFixed(2) ?? null],
  ];
  const known = all.filter((row): row is [string, string] => row[1] !== null);
  const missing = all.filter((row) => row[1] === null).map((row) => row[0].replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase()));
  const field = [profile.industry, profile.sector].filter((item) => item !== "Unknown").join(", ");

  return (
    <div className="grid gap-10 px-4 py-5 sm:px-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="max-w-prose">
        {field ? <p className="mb-3 text-sm text-muted-foreground">{field}</p> : null}
        <p className="leading-7">{profile.summary}</p>
        {profile.website ? (
          <a href={profile.website} target="_blank" rel="noreferrer" className="mt-4 inline-block underline underline-offset-4 hover:text-muted-foreground">
            Visit website
          </a>
        ) : null}
      </div>
      <div>
        <Rows rows={known} />
        {missing.length ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Not available from Yahoo Finance right now: {missing.join(", ")}.</p>
        ) : null}
      </div>
    </div>
  );
}

type Row = [string, ReactNode];

function Rows({ rows, className }: { rows: Row[]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-border border-y border-border text-sm tabular-nums", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-4 py-6 sm:px-6">
      <p className="font-medium">{title}</p>
      <p className="mt-1 max-w-prose text-muted-foreground">{children}</p>
    </div>
  );
}
