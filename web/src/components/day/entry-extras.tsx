import {
  CloudDrizzleIcon,
  CloudFogIcon,
  CloudIcon,
  CloudLightningIcon,
  CloudRainIcon,
  CloudSnowIcon,
  CloudSunIcon,
  SunIcon,
  type LucideIcon,
} from 'lucide-react';

import type { Inspiration, Weather } from '@/lib/api/types';
import { describeWeather, shortPlace } from '@/lib/weather';

/** Icons for WMO weather codes. */
function weatherIcon(code: number): LucideIcon {
  if (code <= 1) return SunIcon;
  if (code === 2) return CloudSunIcon;
  if (code === 3) return CloudIcon;
  if (code <= 48) return CloudFogIcon;
  if (code <= 57) return CloudDrizzleIcon;
  if (code <= 67 || (code >= 80 && code <= 82)) return CloudRainIcon;
  if (code <= 86) return CloudSnowIcon;
  return CloudLightningIcon;
}

type EntryExtrasProps = { inspiration?: Inspiration | null; weather?: Weather | null };

/** The day's weather and its quote or verse, between the title and the entry. */
export function EntryExtras({ inspiration, weather }: EntryExtrasProps) {
  if (!inspiration && !weather) return null;
  const Icon = weather && weatherIcon(weather.code);
  return (
    <div className="flex flex-col gap-3">
      {weather && Icon && (
        <p className="flex items-start gap-2 text-sm text-ink-2">
          <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <span>
            {shortPlace(weather.place)} · {describeWeather(weather)}
          </span>
        </p>
      )}
      {inspiration && (
        <figure className="border-l-2 border-accent pl-4">
          <blockquote className="font-serif text-lg italic">{inspiration.text}</blockquote>
          <figcaption className="mt-1 text-sm text-ink-2">{inspiration.source}</figcaption>
        </figure>
      )}
    </div>
  );
}
