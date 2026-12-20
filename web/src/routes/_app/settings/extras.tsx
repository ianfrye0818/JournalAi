import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { MapPinIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { SubScreen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, TextField } from '@/components/ui/field';
import type { InspirationMode, TemperatureUnit } from '@/lib/api/types';
import { placesQuery } from '@/lib/api/weather';
import { useAuth } from '@/lib/auth';
import { messageFor } from '@/lib/utils';

export const Route = createFileRoute('/_app/settings/extras')({ component: ExtrasSettings });

/** The quote or verse and the weather on each new entry. Every choice saves right away. */
function ExtrasSettings() {
  const { user, updateProfile } = useAuth();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const places = useQuery(placesQuery(query));
  const location = user?.weatherLocation ?? null;

  const save = async (patch: Parameters<typeof updateProfile>[0], done: string) => {
    setBusy(true);
    try {
      await updateProfile(patch);
      toast.success(done);
      return true;
    } catch (err) {
      toast.error(messageFor(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <SubScreen title="Quote and weather" back="/settings" backLabel="Settings">
      <p className="text-ink-2">
        Added to each entry when it’s first written. Regenerating an entry keeps the ones it has.
      </p>
      <Select
        label="Start entries with"
        hint={
          <>
            Quotes provided by{' '}
            <a href="https://zenquotes.io/" target="_blank" rel="noreferrer" className="underline">
              ZenQuotes API
            </a>
            . Verses are from the World English Bible.
          </>
        }
        disabled={!user || busy}
        value={user?.inspirationMode ?? 'either'}
        onChange={(e) => void save({ inspirationMode: e.target.value as InspirationMode }, 'Saved.')}
      >
        <option value="either">A quote or a Bible verse</option>
        <option value="quote">A quote</option>
        <option value="verse">A Bible verse</option>
        <option value="off">Nothing</option>
      </Select>

      <Card>
        <h2 className="eyebrow">Weather</h2>
        {location ? (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2">
              <MapPinIcon aria-hidden className="size-4 shrink-0 text-accent" />
              {location.name}
            </span>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => void save({ weatherLocation: null }, 'Weather turned off.')}
            >
              Remove
            </Button>
          </div>
        ) : (
          <p className="text-ink-2">Choose a location to show its weather on your entries.</p>
        )}
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(text.trim());
          }}
        >
          <TextField
            label={location ? 'Change location' : 'Location'}
            placeholder="City or ZIP code"
            enterKeyHint="search"
            autoComplete="off"
            required
            minLength={2}
            maxLength={100}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            icon={SearchIcon}
            className="self-start"
            loading={places.isFetching}
            disabled={!user || text.trim().length < 2}
          >
            Search
          </Button>
        </form>
        <div role="status">
          {places.isError && <p className="text-sm text-danger">{messageFor(places.error)}</p>}
          {places.data?.length === 0 && (
            <p className="text-sm text-ink-2">No places found. Try just the city name.</p>
          )}
        </div>
        {places.data && places.data.length > 0 && (
          <ul aria-label="Matching places" className="flex flex-col divide-y divide-line">
            {places.data.map((place) => (
              <li key={`${place.latitude},${place.longitude}`}>
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-12 w-full py-2 text-left hover:text-accent disabled:opacity-50"
                  onClick={async () => {
                    if (!(await save({ weatherLocation: place }, 'Weather location saved.'))) return;
                    setText('');
                    setQuery('');
                  }}
                >
                  {place.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <Select
          label="Temperature"
          hint={
            <>
              Weather data by{' '}
              <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
                Open-Meteo.com
              </a>
            </>
          }
          disabled={!user || busy}
          value={user?.temperatureUnit ?? 'fahrenheit'}
          onChange={(e) => void save({ temperatureUnit: e.target.value as TemperatureUnit }, 'Saved.')}
        >
          <option value="fahrenheit">Fahrenheit (°F)</option>
          <option value="celsius">Celsius (°C)</option>
        </Select>
      </Card>
    </SubScreen>
  );
}
