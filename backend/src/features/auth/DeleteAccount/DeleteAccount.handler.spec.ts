import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { TokenService } from '@src/services/token.service';
import { DeleteAccountHandler } from './DeleteAccount.handler';
import { DeleteAccountCommand } from './DeleteAccount.command';
describe('DeleteAccount', () => {
  const revokeAll = jest.fn();
  const deleteUser = jest.fn();
  const findPhotos = jest.fn();
  const storage = { enabled: true, delete: jest.fn() };
  const handler = new DeleteAccountHandler(
    {
      user: { delete: deleteUser },
      photo: { findMany: findPhotos },
    } as unknown as PrismaService,
    { revokeAll } as unknown as TokenService,
    storage as unknown as PhotoStorage,
  );
  beforeEach(() => {
    jest.resetAllMocks();
    findPhotos.mockResolvedValue([]);
    storage.enabled = true;
  });
  it('revokes every session and deletes the authenticated user (relations cascade)', async () => {
    await handler.execute(new DeleteAccountCommand('user-1'));
    expect(revokeAll).toHaveBeenCalledWith('user-1');
    expect(deleteUser).toHaveBeenCalledWith({ where: { id: 'user-1' } });
  });
  it('deletes the photo files, and keeps the account if that fails', async () => {
    findPhotos.mockResolvedValue([{ id: 'p-1' }, { id: 'p-2' }]);
    await handler.execute(new DeleteAccountCommand('user-1'));
    expect(storage.delete.mock.calls).toEqual([
      ['user-1/p-1.jpg'],
      ['user-1/p-2.jpg'],
    ]);
    deleteUser.mockClear();
    storage.delete.mockRejectedValue(new Error('R2 down'));
    await expect(
      handler.execute(new DeleteAccountCommand('user-1')),
    ).rejects.toThrow('R2 down');
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it('still deletes the account when R2 is not configured', async () => {
    findPhotos.mockResolvedValue([{ id: 'p-1' }]);
    storage.enabled = false;
    await handler.execute(new DeleteAccountCommand('user-1'));
    expect(storage.delete).not.toHaveBeenCalled();
    expect(deleteUser).toHaveBeenCalled();
  });
  it('keeps data when token revocation fails', async () => {
    revokeAll.mockRejectedValue(new Error('Redis down'));
    await expect(
      handler.execute(new DeleteAccountCommand('user-1')),
    ).rejects.toThrow('Redis down');
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
