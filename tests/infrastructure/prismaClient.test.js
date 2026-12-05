const PrismaClientSingleton = require('../../src/infrastructure/database/prismaClient');

describe('PrismaClientSingleton (Singleton)', () => {
  afterAll(() => PrismaClientSingleton.disconnect());

  it('sempre devolve a mesma instância', () => {
    const primeira = PrismaClientSingleton.getInstance();
    const segunda = PrismaClientSingleton.getInstance();
    expect(primeira).toBe(segunda);
  });

  it('não permite criar instâncias com "new"', () => {
    expect(() => new PrismaClientSingleton()).toThrow();
  });

  it('cria uma nova instância depois de desconectar', async () => {
    const antes = PrismaClientSingleton.getInstance();
    await PrismaClientSingleton.disconnect();
    expect(PrismaClientSingleton.getInstance()).not.toBe(antes);
  });
});
