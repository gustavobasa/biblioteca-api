const { setTimeout: esperar } = require('node:timers/promises');
const { PersistenceUnavailableError } = require('../../src/utils/errors');
const PrismaTransactionManager = require('../../src/infrastructure/database/PrismaTransactionManager');

jest.mock('node:timers/promises', () => ({
  setTimeout: jest.fn(),
}));

describe('PrismaTransactionManager', () => {
  const tx = { cliente: 'tx' };
  let prisma;
  let criarRepositorios;

  beforeEach(() => {
    esperar.mockReset().mockResolvedValue(undefined);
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
    const primeiroTx = { cliente: 'primeira tentativa' };
    prisma.$transaction.mockImplementationOnce(async (callback) => {
      await callback(primeiroTx);
      throw conflito;
    });
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);
    const trabalho = jest.fn(({ livroRepository }) => livroRepository.db);

    await expect(manager.executar(trabalho)).resolves.toBe(tx);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(criarRepositorios).toHaveBeenNthCalledWith(1, primeiroTx);
    expect(criarRepositorios).toHaveBeenNthCalledWith(2, tx);
    expect(trabalho).toHaveBeenCalledTimes(2);
    expect(esperar).toHaveBeenCalledTimes(1);
    expect(esperar).toHaveBeenCalledWith(20);
    expect(esperar.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.$transaction.mock.invocationCallOrder[1],
    );
  });

  it('desiste após o número máximo de tentativas', async () => {
    const conflito = Object.assign(new Error('write conflict'), { code: 'P2034' });
    prisma.$transaction.mockRejectedValue(conflito);
    const manager = new PrismaTransactionManager(prisma, criarRepositorios, { maxTentativas: 2 });

    await expect(manager.executar(async () => 'ok')).rejects.toBeInstanceOf(
      PersistenceUnavailableError,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(esperar).toHaveBeenCalledTimes(1);
  });

  it('traduz o timeout P1008 para indisponibilidade sem repetir a transação', async () => {
    prisma.$transaction.mockRejectedValueOnce(
      Object.assign(new Error('timeout'), { code: 'P1008' }),
    );
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);

    await expect(manager.executar(async () => 'ok')).rejects.toMatchObject({ statusCode: 503 });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(esperar).not.toHaveBeenCalled();
  });

  it('não repete uma falha cujo resultado da transação é desconhecido', async () => {
    const falha = Object.assign(new Error('falha de transação'), { code: 'P2028' });
    prisma.$transaction.mockRejectedValueOnce(falha);
    const manager = new PrismaTransactionManager(prisma, criarRepositorios);

    await expect(manager.executar(async () => 'ok')).rejects.toBe(falha);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(esperar).not.toHaveBeenCalled();
  });
});
