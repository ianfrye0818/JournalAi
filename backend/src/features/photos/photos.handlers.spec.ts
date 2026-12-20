import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { PhotoStorage } from '@src/services/photo-storage.service';
import type { PrismaService } from '@src/services/prisma.service';
import { DeletePhotoCommand } from './DeletePhoto/DeletePhoto.command';
import { DeletePhotoHandler } from './DeletePhoto/DeletePhoto.handler';
import { GetPhotoFileHandler } from './GetPhotoFile/GetPhotoFile.handler';
import { GetPhotoFileQuery } from './GetPhotoFile/GetPhotoFile.query';
import { UploadPhotoCommand } from './UploadPhoto/UploadPhoto.command';
import { UploadPhotoHandler } from './UploadPhoto/UploadPhoto.handler';

const USER = 'user-1';
const ID = '2d6f1d0b-8a3c-4c1e-b7a9-5e0f4c2a9b11';
const KEY = `${USER}/${ID}.jpg`;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);

describe('photos', () => {
  const photo = {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    deleteMany: jest.fn(),
  };
  const prisma = {
    photo,
    dailySession: { upsert: jest.fn() },
  } as unknown as PrismaService;
  const store = {
    enabled: true,
    put: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
  };
  const storage = store as unknown as PhotoStorage;

  beforeEach(() => {
    jest.resetAllMocks();
    store.enabled = true;
    photo.findUnique.mockResolvedValue(null);
    (prisma.dailySession.upsert as jest.Mock).mockResolvedValue({ id: 's-1' });
  });

  describe('upload', () => {
    const request = {
      localDate: '2026-12-20',
      addedAt: new Date('2026-12-20T18:00:00Z'),
      width: 2048,
      height: 1536,
    };
    const upload = (file: unknown = JPEG) =>
      new UploadPhotoHandler(prisma, storage).execute(
        new UploadPhotoCommand(USER, ID, request, file),
      );

    it('stores the file, then files it under its day', async () => {
      await upload();
      expect(store.put).toHaveBeenCalledWith(KEY, JPEG);
      expect(photo.create).toHaveBeenCalledWith({
        data: {
          id: ID,
          userId: USER,
          sessionId: 's-1',
          addedAt: request.addedAt,
          width: 2048,
          height: 1536,
          size: JPEG.length,
        },
      });
    });

    it('does nothing for a photo it already has', async () => {
      photo.findUnique.mockResolvedValue({ userId: USER });
      await upload();
      expect(store.put).not.toHaveBeenCalled();
    });

    it("refuses another account's photo id", async () => {
      photo.findUnique.mockResolvedValue({ userId: 'someone-else' });
      await expect(upload()).rejects.toThrow(ConflictException);
      expect(store.put).not.toHaveBeenCalled();
    });

    it('records nothing when the file could not be stored', async () => {
      store.put.mockRejectedValue(new Error('R2 down'));
      await expect(upload()).rejects.toThrow('R2 down');
      expect(photo.create).not.toHaveBeenCalled();
    });

    it('rejects anything but a JPEG', async () => {
      await expect(upload(Buffer.from('<svg/>'))).rejects.toThrow(
        UnsupportedMediaTypeException,
      );
      await expect(upload({})).rejects.toThrow(UnsupportedMediaTypeException);
    });

    it('answers 503 until R2 is configured', async () => {
      store.enabled = false;
      await expect(upload()).rejects.toThrow(ServiceUnavailableException);
    });
  });

  it("reads only the user's own files", async () => {
    const handler = new GetPhotoFileHandler(prisma, storage);
    photo.findFirst.mockResolvedValue(null);
    await expect(
      handler.execute(new GetPhotoFileQuery(USER, ID)),
    ).rejects.toThrow(NotFoundException);
    expect(store.get).not.toHaveBeenCalled();

    photo.findFirst.mockResolvedValue({ id: ID });
    store.get.mockResolvedValue(JPEG);
    await expect(
      handler.execute(new GetPhotoFileQuery(USER, ID)),
    ).resolves.toBe(JPEG);
    expect(store.get).toHaveBeenCalledWith(KEY);
  });

  it('keeps the row when the file could not be deleted', async () => {
    const handler = new DeletePhotoHandler(prisma, storage);
    store.delete.mockRejectedValueOnce(new Error('R2 down'));
    await expect(
      handler.execute(new DeletePhotoCommand(USER, ID)),
    ).rejects.toThrow('R2 down');
    expect(photo.deleteMany).not.toHaveBeenCalled();

    await handler.execute(new DeletePhotoCommand(USER, ID));
    expect(photo.deleteMany).toHaveBeenCalledWith({
      where: { id: ID, userId: USER },
    });
  });
});
