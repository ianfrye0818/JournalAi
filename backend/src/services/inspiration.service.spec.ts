import { BIBLE_VERSES } from './bible-verses';
import { InspirationService } from './inspiration.service';

describe(InspirationService, () => {
  const service = new InspirationService();
  let fetchMock: jest.SpyInstance;
  let random: jest.SpyInstance;
  const respond = (body: unknown, status = 200) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
    random = jest.spyOn(Math, 'random');
  });
  afterEach(() => {
    fetchMock.mockRestore();
    random.mockRestore();
  });

  it('picks nothing when off', async () => {
    await expect(service.pick('off', new Set())).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('picks a verse that was not used recently', async () => {
    const [last, ...used] = BIBLE_VERSES;
    await expect(
      service.pick('verse', new Set(used.map((v) => v.text))),
    ).resolves.toEqual({
      kind: 'verse',
      text: last.text,
      source: last.reference,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts over once every verse was used', async () => {
    const all = new Set(BIBLE_VERSES.map((v) => v.text));
    await expect(service.pick('verse', all)).resolves.toMatchObject({
      kind: 'verse',
    });
  });

  it('picks a fresh, short quote', async () => {
    respond([
      { q: 'Used already', a: 'A' },
      { q: 'x'.repeat(300), a: 'B' },
      { q: 'Just right ', a: 'C' },
    ]);
    await expect(
      service.pick('quote', new Set(['Used already'])),
    ).resolves.toEqual({ kind: 'quote', text: 'Just right', source: 'C' });
  });

  it('never shows the rate-limit notice as a quote', async () => {
    respond([{ q: 'Too many requests.', a: 'zenquotes.io' }]);
    await expect(service.pick('quote', new Set())).resolves.toBeNull();
  });

  it('falls back to a verse only when verses are welcome', async () => {
    random.mockReturnValue(0.9); // the quote side of "either"
    respond({}, 503);
    await expect(service.pick('either', new Set())).resolves.toMatchObject({
      kind: 'verse',
    });
    await expect(service.pick('quote', new Set())).resolves.toBeNull();
  });
});
