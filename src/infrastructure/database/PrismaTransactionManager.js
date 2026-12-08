/**
 * Gerenciador de transações (abstração da unidade de trabalho).
 *
 * Os services não conhecem o Prisma: eles só chamam
 *
 *   transactionManager.executar(async ({ livroRepository, emprestimoRepository }) => { ... })
 *
 * e recebem repositories ligados à MESMA transação do banco. Se o trabalho
 * lançar qualquer erro, o Prisma faz rollback de tudo (nada é gravado pela
 * metade, ex.: estoque reduzido sem empréstimo registrado).
 *
 * Conflitos transitórios de escrita (P2034: write conflict/deadlock) são
 * repetidos algumas vezes, pois a transação inteira é refeita do zero.
 */
const CODIGO_CONFLITO_TRANSACAO = 'P2034';

class PrismaTransactionManager {
  /**
   * @param {import('@prisma/client').PrismaClient} prisma
   * @param {(db: object) => object} criarRepositorios monta os repositories para um cliente/tx
   * @param {{ maxTentativas?: number }} [opcoes]
   */
  constructor(prisma, criarRepositorios, { maxTentativas = 3 } = {}) {
    this.prisma = prisma;
    this.criarRepositorios = criarRepositorios;
    this.maxTentativas = maxTentativas;
  }

  async executar(trabalho) {
    for (let tentativa = 1; ; tentativa += 1) {
      try {
        return await this.prisma.$transaction((tx) => trabalho(this.criarRepositorios(tx)));
      } catch (erro) {
        const podeRepetir =
          erro?.code === CODIGO_CONFLITO_TRANSACAO && tentativa < this.maxTentativas;
        if (!podeRepetir) throw erro;
      }
    }
  }
}

module.exports = PrismaTransactionManager;
