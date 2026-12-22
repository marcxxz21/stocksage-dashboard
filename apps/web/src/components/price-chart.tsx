"use client";

import { KeyboardEvent, PointerEvent, useEffect, useRef, useState } from "react";

import { compactNumber, currency, tradingDay } from "@/lib/format";
import type { StockSageAnalysis } from "@/lib/stocksage-types";
import { cn } from "@/lib/utils";

const RANGES = [
  { label: "1M", days: 22 },
  { label: "3M", days: 66 },
  { label: "6M", days: 126 },
];

const AXIS_WIDTH = 64;
const TOP = 12;
const VOLUME_HEIGHT = 44;
const RSI_HEIGHT = 64;
const RSI_GAP = 26;
const DATE_HEIGHT = 24;

export type PlanLevels = { target: number; stop: number };

function niceTicks(min: number, max: number, count: number) {
  const rough = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * magnitude).find((unit) => unit >= rough) ?? magnitude * 10;
  const ticks: number[] = [];
  for (let tick = Math.ceil(min / step) * step; tick <= max; tick += step) {
    ticks.push(tick);
  }
  return { ticks, decimals: step < 1 ? 2 : step % 1 ? 1 : 0 };
}

function linePath(points: Array<[number, number]>) {
  return points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
}

/** Moves overlapping axis tags apart, keeping their order. */
function spread<T extends { y: number }>(tags: T[], gap: number) {
  const sorted = [...tags].sort((a, b) => a.y - b.y);
  for (let index = 1; index < sorted.length; index += 1) {
    sorted[index] = { ...sorted[index], y: Math.max(sorted[index].y, sorted[index - 1].y + gap) };
  }
  return sorted;
}

export function PriceChart({ analysis, plan }: { analysis: StockSageAnalysis; plan?: PlanLevels }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [days, setDays] = useState(66);
  const [cursor, setCursor] = useState<number | null>(null);
  const [pointerY, setPointerY] = useState<number | null>(null);

  useEffect(() => {
    if (!container.current) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const history = analysis.chart.slice(-days);
  const forecast = analysis.forecast?.path ?? [];
  const height = width < 520 ? 420 : 660;
  const plotWidth = Math.max(width - AXIS_WIDTH, 1);
  const rsiBottom = height - DATE_HEIGHT;
  const rsiTop = rsiBottom - RSI_HEIGHT;
  const volumeBottom = rsiTop - RSI_GAP;
  const priceBottom = volumeBottom - VOLUME_HEIGHT - 12;

  const values = [
    ...history.flatMap((point) => [point.high, point.low, point.ma20 ?? point.close, point.ma50 ?? point.close]),
    ...forecast.flatMap((point) => [point.upper, point.lower]),
    ...(plan ? [plan.target, plan.stop] : []),
  ];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low) * 0.05 || 1;
  const yMin = low - pad;
  const yMax = high + pad;
  const maxVolume = Math.max(...history.map((point) => point.volume), 1);

  const slot = plotWidth / (history.length + forecast.length);
  const candle = Math.max(1.5, Math.min(9, slot * 0.62));
  const x = (index: number) => (index + 0.5) * slot;
  const y = (value: number) => TOP + ((yMax - value) / (yMax - yMin)) * (priceBottom - TOP);

  const rsiY = (value: number) => rsiBottom - (value / 100) * RSI_HEIGHT;
  const rsiLine = linePath(history.flatMap((point, index) => (point.rsi === null ? [] : [[x(index), rsiY(point.rsi)] as [number, number]])));
  const priceAtPointer = pointerY !== null && pointerY >= TOP && pointerY <= priceBottom ? yMax - ((pointerY - TOP) / (priceBottom - TOP)) * (yMax - yMin) : null;

  const average = (key: "ma20" | "ma50") =>
    linePath(history.flatMap((point, index) => (point[key] === null ? [] : [[x(index), y(point[key])] as [number, number]])));

  const last = history[history.length - 1];
  const origin: [number, number] = [x(history.length - 1), y(last.close)];
  const ahead = (key: "price" | "upper" | "lower") =>
    forecast.map((point, index) => [x(history.length + index), y(point[key])] as [number, number]);

  const { ticks, decimals } = niceTicks(yMin, yMax, width < 520 ? 4 : 6);
  const tags = spread(
    [
      { y: y(last.close), text: last.close.toFixed(2), className: "fill-foreground", textClass: "fill-background" },
      ...(plan
        ? [
            { y: y(plan.target), text: plan.target.toFixed(2), className: "fill-gain", textClass: "fill-background" },
            { y: y(plan.stop), text: plan.stop.toFixed(2), className: "fill-loss", textClass: "fill-background" },
          ]
        : []),
    ],
    20,
  );

  const dates = [...history.map((point) => point.date), ...forecast.map((point) => point.date)];
  const dateStep = Math.max(1, Math.ceil(dates.length / Math.max(2, Math.floor(plotWidth / 90))));

  const active = cursor === null ? null : Math.min(cursor, dates.length - 1);
  const candleAt = active === null ? last : history[active];
  const forecastAt = active !== null && active >= history.length ? forecast[active - history.length] : null;

  function trackPointer(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const offset = event.clientX - box.left;
    setPointerY(offset > plotWidth ? null : event.clientY - box.top);
    setCursor(offset > plotWidth ? null : Math.max(0, Math.floor(offset / slot)));
  }

  function trackKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setPointerY(null);
      const from = active ?? history.length - 1;
      setCursor(Math.max(0, Math.min(dates.length - 1, from + (event.key === "ArrowLeft" ? -1 : 1))));
    } else if (event.key === "Escape") {
      setCursor(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <p className="flex min-h-10 flex-wrap content-start gap-x-4 text-xs leading-5 text-muted-foreground tabular-nums sm:min-h-5" aria-live="polite">
          {forecastAt ? (
            <>
              <span className="text-foreground">{tradingDay(forecastAt.date, true)}</span>
              <span>Forecast {currency(forecastAt.price)}</span>
              <span>
                Range {currency(forecastAt.lower)} to {currency(forecastAt.upper)}
              </span>
            </>
          ) : candleAt ? (
            <>
              <span className="text-foreground">{tradingDay(candleAt.date, true)}</span>
              <span>Open {candleAt.open.toFixed(2)}</span>
              <span>High {candleAt.high.toFixed(2)}</span>
              <span>Low {candleAt.low.toFixed(2)}</span>
              <span>Close {candleAt.close.toFixed(2)}</span>
              <span>Volume {compactNumber(candleAt.volume)}</span>
              {candleAt.rsi === null ? null : <span>RSI {candleAt.rsi.toFixed(0)}</span>}
            </>
          ) : null}
        </p>
        <div className="flex gap-1" role="group" aria-label="Chart range">
          {RANGES.map((range) => (
            <button
              key={range.label}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => {
                setDays(range.days);
                setCursor(null);
              }}
              className={cn(
                "h-11 min-w-11 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:h-7 md:min-w-0",
                days === range.days && "bg-muted text-foreground",
              )}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={container}
        tabIndex={0}
        role="group"
        aria-label={`${analysis.ticker} daily price chart. Use the left and right arrow keys to read each day.`}
        onKeyDown={trackKeys}
        onBlur={() => setCursor(null)}
        className="mt-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        style={{ height }}
      >
        {width > 0 ? (
          <svg
            width={width}
            height={height}
            aria-hidden="true"
            className="block touch-pan-y text-xs tabular-nums select-none"
            onPointerMove={trackPointer}
            onPointerDown={trackPointer}
            onPointerLeave={() => {
              setCursor(null);
              setPointerY(null);
            }}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={0} x2={plotWidth} y1={y(tick)} y2={y(tick)} className="stroke-foreground/8" />
                {tags.every((tag) => Math.abs(tag.y - y(tick)) > 16) ? (
                  <text x={plotWidth + 8} y={y(tick) + 4} className="fill-muted-foreground">
                    {tick.toFixed(decimals)}
                  </text>
                ) : null}
              </g>
            ))}

            {dates.map((date, index) =>
              index % dateStep === Math.floor(dateStep / 2) ? (
                <text key={date} x={x(index)} y={height - 6} textAnchor="middle" className="fill-muted-foreground">
                  {tradingDay(date)}
                </text>
              ) : null,
            )}

            {forecast.length ? (
              <>
                <path d={`${linePath([origin, ...ahead("upper"), ...ahead("lower").reverse()])}Z`} className="fill-forecast/15" />
                <path d={linePath([origin, ...ahead("price")])} strokeDasharray="5 4" className="fill-none stroke-forecast stroke-2" />
              </>
            ) : null}

            {history.map((point, index) => {
              const color = point.close >= point.open ? "fill-gain stroke-gain" : "fill-loss stroke-loss";
              const bodyTop = y(Math.max(point.open, point.close));
              const volume = (point.volume / maxVolume) * VOLUME_HEIGHT;
              return (
                <g key={point.date} className={color}>
                  <line x1={x(index)} x2={x(index)} y1={y(point.high)} y2={y(point.low)} />
                  <rect
                    x={x(index) - candle / 2}
                    y={bodyTop}
                    width={candle}
                    height={Math.max(1, y(Math.min(point.open, point.close)) - bodyTop)}
                    stroke="none"
                  />
                  <rect x={x(index) - candle / 2} y={volumeBottom - volume} width={candle} height={volume} stroke="none" opacity={0.35} />
                </g>
              );
            })}

            <path d={average("ma20")} className="fill-none stroke-foreground/80" strokeWidth={1.5} />
            <path d={average("ma50")} className="fill-none stroke-muted-foreground" strokeWidth={1.5} strokeDasharray="2 3" />

            <text x={0} y={rsiTop - 8} className="fill-muted-foreground">
              RSI, 14 days
            </text>
            <rect x={0} y={rsiY(70)} width={plotWidth} height={rsiY(30) - rsiY(70)} className="fill-foreground/4" />
            {[70, 30].map((level) => (
              <g key={level}>
                <line x1={0} x2={plotWidth} y1={rsiY(level)} y2={rsiY(level)} className="stroke-foreground/15" />
                <text x={plotWidth + 8} y={rsiY(level) + 4} className="fill-muted-foreground">
                  {level}
                </text>
              </g>
            ))}
            <path d={rsiLine} className="fill-none stroke-foreground/80" strokeWidth={1.25} />

            {plan ? (
              <>
                <line x1={0} x2={plotWidth} y1={y(plan.target)} y2={y(plan.target)} strokeDasharray="6 4" className="stroke-gain" />
                <line x1={0} x2={plotWidth} y1={y(plan.stop)} y2={y(plan.stop)} strokeDasharray="6 4" className="stroke-loss" />
                <text x={0} y={y(plan.target) - 6} className="fill-gain stroke-background stroke-4 font-medium [paint-order:stroke]">
                  Target
                </text>
                <text x={0} y={y(plan.stop) + 16} className="fill-loss stroke-background stroke-4 font-medium [paint-order:stroke]">
                  Stop
                </text>
              </>
            ) : null}

            {active !== null ? (
              <line x1={x(active)} x2={x(active)} y1={TOP} y2={rsiBottom} className="stroke-foreground/40" />
            ) : null}
            {pointerY !== null && priceAtPointer !== null ? (
              <line x1={0} x2={plotWidth} y1={pointerY} y2={pointerY} strokeDasharray="2 3" className="stroke-foreground/40" />
            ) : null}

            {tags.map((tag) => (
              <g key={tag.className}>
                <rect x={plotWidth + 2} y={tag.y - 9} width={AXIS_WIDTH - 2} height={18} rx={2} className={tag.className} />
                <text x={plotWidth + 8} y={tag.y + 4} className={cn("font-medium", tag.textClass)}>
                  {tag.text}
                </text>
              </g>
            ))}
            {pointerY !== null && priceAtPointer !== null ? (
              <>
                <rect x={plotWidth + 2} y={pointerY - 9} width={AXIS_WIDTH - 2} height={18} rx={2} className="fill-secondary" />
                <text x={plotWidth + 8} y={pointerY + 4} className="fill-foreground font-medium">
                  {priceAtPointer.toFixed(2)}
                </text>
              </>
            ) : null}
          </svg>
        ) : null}
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <LegendItem label="20-day average" className="border-foreground/80" />
        <LegendItem label="50-day average" className="border-dotted border-muted-foreground" />
        {forecast.length ? <LegendItem label="Forecast, with 80% range" className="border-dashed border-forecast" /> : null}
      </ul>
    </div>
  );
}

function LegendItem({ label, className }: { label: string; className: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={cn("w-5 border-t-2", className)} />
      {label}
    </li>
  );
}
