import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from './configService/config.service';
import { PhotoStorage } from './photo-storage.service';

const R2 = {
  R2_ACCOUNT_ID: 'acc',
  R2_BUCKET: 'photos',
  R2_ACCESS_KEY_ID: 'id',
  R2_SECRET_ACCESS_KEY: 'secret',
};
const make = (env: Partial<typeof R2>) =>
  new PhotoStorage({ getAll: () => env } as unknown as ConfigService);

describe(PhotoStorage, () => {
  let fetchMock: jest.SpyInstance;
  const respond = (body: BodyInit | null, status = 200) =>
    fetchMock.mockResolvedValue(new Response(body, { status }));
  const sent = () => (fetchMock.mock.calls[0] as [Request])[0];

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  it.each([{}, { ...R2, R2_BUCKET: undefined }, { ...R2, R2_BUCKET: ' ' }])(
    'is off, without throwing, when a setting is missing',
    async (env) => {
      const storage = make(env);
      expect(storage.enabled).toBe(false);
      await expect(storage.put('u/p.jpg', Buffer.from('x'))).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('signs requests to the bucket', async () => {
    respond(null);
    await make(R2).put('u/p.jpg', Buffer.from('file'));
    expect(sent().method).toBe('PUT');
    expect(sent().url).toBe(
      'https://acc.r2.cloudflarestorage.com/photos/u/p.jpg',
    );
    expect(sent().headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=id\//,
    );
  });

  it('reads a file, and null for a missing one', async () => {
    respond('file');
    await expect(make(R2).get('u/p.jpg')).resolves.toEqual(Buffer.from('file'));
    respond('<Error><Code>NoSuchKey</Code></Error>', 404);
    await expect(make(R2).get('u/p.jpg')).resolves.toBeNull();
  });

  it('turns a wrong key, bucket or network into a 502', async () => {
    const storage = make(R2);
    respond('<Error><Code>SignatureDoesNotMatch</Code></Error>', 403);
    await expect(storage.get('k')).rejects.toThrow(BadGatewayException);
    respond('<Error><Code>NoSuchBucket</Code></Error>', 404);
    await expect(storage.delete('k')).rejects.toThrow(BadGatewayException);
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(storage.get('k')).rejects.toThrow(BadGatewayException);
  });
});
