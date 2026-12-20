import { Injectable, Logger } from '@nestjs/common';
import { InspirationMode } from '@prisma/generated';
import { formatError } from '@src/lib/utils';
import { sample } from 'lodash';
import z from 'zod';
import { BIBLE_VERSES } from './bible-verses';

const TIMEOUT_MS = 8_000;
/** Longer quotes would push the entry itself down the screen. */
const MAX_QUOTE_LENGTH = 240;

const quotesSchema = z.array(z.object({ q: z.string(), a: z.string() }));

export type Inspiration = {
  kind: 'quote' | 'verse';
  text: string;
  /** Who said it, or the verse reference. */
  source: string;
};

/** Picks a random quote (ZenQuotes) or Bible verse (bundled, World English Bible). */
@Injectable()
export class InspirationService {
  private readonly logger = new Logger(InspirationService.name);

  /** `recent` holds texts not to repeat. Null when off, or when no quote could be fetched. */
  async pick(
    mode: InspirationMode,
    recent: ReadonlySet<string>,
  ): Promise<Inspiration | null> {
    if (mode === InspirationMode.off) return null;
    if (mode === InspirationMode.verse) return this.verse(recent);
    if (mode === InspirationMode.either && Math.random() < 0.5) {
      return this.verse(recent);
    }
    try {
      const quote = await this.quote(recent);
      if (quote) return quote;
    } catch (error) {
      this.logger.warn(`Could not fetch a quote: ${formatError(error)}`);
    }
    return mode === InspirationMode.either ? this.verse(recent) : null;
  }

  private verse(recent: ReadonlySet<string>): Inspiration {
    const fresh = BIBLE_VERSES.filter(({ text }) => !recent.has(text));
    const { reference, text } = sample(fresh.length ? fresh : BIBLE_VERSES)!;
    return { kind: 'verse', text, source: reference };
  }

  private async quote(
    recent: ReadonlySet<string>,
  ): Promise<Inspiration | null> {
    const response = await fetch('https://zenquotes.io/api/quotes', {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`ZenQuotes answered HTTP ${response.status}`);
    }
    const quotes = quotesSchema
      .parse(await response.json())
      .map(({ q, a }) => ({ text: q.trim(), source: a.trim() }))
      .filter(
        ({ text, source }) =>
          text &&
          text.length <= MAX_QUOTE_LENGTH &&
          // Its rate-limit notice arrives as a "quote" by zenquotes.io.
          source.toLowerCase() !== 'zenquotes.io' &&
          !recent.has(text),
      );
    const quote = sample(quotes);
    return quote ? { kind: 'quote', ...quote } : null;
  }
}
