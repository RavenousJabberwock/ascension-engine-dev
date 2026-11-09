import type { EstateState } from "../../core/estate";
import { currentCondition } from "../../core/livingWorld";
import { Newspaper, Leaf, CloudSun, CalendarDays } from "lucide-react";
import { seasonFor, seasonYear, daysLeftInSeason } from "../../core/seasons";
import { currentWeather, weatherDanger } from "../../core/weather";
import { nextFestival } from "../../core/dailyEvents";

export function MarketCondition({ estate }: { estate: EstateState }) {
  const condition = currentCondition(estate);
  const multipliers = (condition?.["multipliers"] ?? {}) as Record<string, number>;
  const season = seasonFor(estate.day);
  const seasonal = (season?.["multipliers"] ?? {}) as Record<string, number>;
  const weather = currentWeather(estate);
  const weatherPrices = (weather?.["multipliers"] ?? {}) as Record<string, number>;
  const danger = weatherDanger(estate);
  const festival = nextFestival(estate.day);
  return (
    <div className="mt-5 border-y border-border py-4">
      {weather && <div className="mb-3">
        <h2 className="flex items-center gap-2 text-lg text-primary"><CloudSun size={18} aria-hidden="true" />{weather.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{weather.description}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {Object.entries(weatherPrices).map(([k, n]) => `${k}: ${n > 1 ? "+" : ""}${Math.round((n - 1) * 100)}%`).join(" · ") || "Usual prices"}
          {danger > 0 && ` · expeditions +${danger} danger`}
        </p>
      </div>}
      {season && <div className="mb-3">
        <h2 className="flex items-center gap-2 text-lg text-primary"><Leaf size={18} aria-hidden="true" />{season.name} · Year {seasonYear(estate.day)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{season.description}</p>
        <p className="mt-1 text-xs text-muted-foreground">{daysLeftInSeason(estate.day)} day(s) left · {Object.entries(seasonal).map(([k, n]) => `${k}: ${n > 1 ? "+" : ""}${Math.round((n - 1) * 100)}%`).join(" · ")}</p>
      </div>}
      {festival && <div className="mb-3">
        <h2 className="flex items-center gap-2 text-lg text-primary"><CalendarDays size={18} aria-hidden="true" />{festival.event.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{festival.day === estate.day ? "Today" : `Day ${festival.day} · in ${festival.day - estate.day} days`}</p>
      </div>}
      <h2 className="flex items-center gap-2 text-lg text-primary"><Newspaper size={18} aria-hidden="true" />{condition?.name ?? "Steady Trade"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{condition?.description ?? "Merchants offer their usual prices across the Marches."}</p>
      {condition && <p className="mt-2 text-xs text-muted-foreground">Through day {estate.regional?.untilDay} · {Object.entries(multipliers).map(([kind, n]) => `${kind}: ${n > 1 ? "+" : ""}${Math.round((n - 1) * 100)}%`).join(" · ") || "Usual prices"}</p>}
    </div>
  );
}

export function RegionalNews({ estate }: { estate: EstateState }) {
  return (
    <section className="mt-5 border-b border-border pb-5">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Newspaper size={20} aria-hidden="true" />News of the Marches</h2>
      {(estate.regional?.news ?? []).length === 0 && <p className="mt-2 text-sm text-muted-foreground">No dispatches have arrived.</p>}
      <ul className="mt-3 space-y-4">
        {(estate.regional?.news ?? []).map((n, i) => (
          <li key={`${n.day}-${i}`} className="border-l-2 border-primary/40 pl-3">
            <p className="text-xs text-muted-foreground">Day {n.day}</p>
            <h3 className="text-foreground">{n.headline}</h3>
            <p className="text-sm text-muted-foreground">{n.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}