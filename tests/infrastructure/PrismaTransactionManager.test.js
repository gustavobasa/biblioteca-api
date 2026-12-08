const PrismaTransactionManager = require('../../src/infrastructure/database/PrismaTransactionManager');

describe('PrismaTransactionManager', () => {
  const tx = { cliente: 'tx' };
  let prisma;
  let criarRepositorios;

  beforeEach(() => {
    prisma = { $transaction: jest.fn((callback) => callback(tx)) };
    criarRepositorios = jest.fn((db) => ({ livroRepository: { db } }));
  });

  it('entrega ao trabalho repositories ligados ao cliente da transação', async () => {
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);

    const resultado = await manager.executar(async ({ livroRepository }) => livroRepository.db);

    expect(resultado).toBe(tx);
    expect(criarRepositorios).toHaveBeenCalledWith(tx);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('propaga erros do trabalho (o Prisma faz o rollback)', async () => {
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);
    const falha = new Error('regra violada');

    await expect(manager.executar(() => Promise.reject(falha))).rejects.toBe(falha);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('repete a transação em conflito de escrita (P2034)', async () => {
    const conflito = Object.assign(new Error('write conflict'), { code: 'P2034' });
    prisma.$transaction.mockRejectedValueOnce(conflito);
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);

    await expect(manager.executar(async () => 'ok')).resolves.toBe('ok');
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('desiste após o número máximo de tentativas', async () => {
    const conflito = Object.assign(new Error('write conflict'), { code: 'P2034' });
    prisma.$transaction.mockRejectedValue(conflito);
    const manager = new PrismaTransactionManager(prisma, criarRepositorios, { maxTentativas: 2 });

    await expect(manager.executar(async () => 'ok')).rejects.toBe(conflito);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });
});
