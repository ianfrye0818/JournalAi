import type { PrismaService } from '@src/services/prisma.service';
import { alertAdmins } from './admin-alert';

describe(alertAdmins, () => {
  const findMany = jest.fn();
  const send = jest.fn();
  const alert = (emails: string[]) =>
    alertAdmins(
      { pushSubscription: { findMany } } as unknown as PrismaService,
      { send },
      emails,
      { title: 'Backup problem', body: 'No backup last night' },
    );
  beforeEach(() => jest.resetAllMocks());

  it("counts the admins' devices it reached", async () => {
    const devices = [{ endpoint: 'a' }, { endpoint: 'b' }];
    findMany.mockResolvedValue(devices);
    send.mockResolvedValueOnce('sent').mockResolvedValueOnce('gone');
    await expect(alert(['me@example.com'])).resolves.toBe(1);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { User: { email: { in: ['me@example.com'] } } },
      }),
    );
    expect(send).toHaveBeenCalledWith(
      devices[0],
      expect.objectContaining({ title: 'Backup problem', tag: 'server' }),
      12 * 60 * 60,
    );
  });

  it('alerts no one without admins', async () => {
    await expect(alert([])).resolves.toBe(0);
    expect(findMany).not.toHaveBeenCalled();
  });
});
