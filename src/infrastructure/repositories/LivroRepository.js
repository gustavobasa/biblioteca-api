/**
 * Repository de Livros (persistência com Prisma).
 *
 * Recebe o cliente do banco pelo construtor: pode ser o PrismaClient (Singleton)
 * ou o cliente de uma transação ("tx"). Devolve sempre entidades de domínio,
 * nunca objetos do Prisma.
 */
const Livro = require('../../domain/entities/Livro');
const { ESTOQUE_MAXIMO } = Livro;
const { NotFoundError } = require('../../utils/errors');
const { comTraducaoDeErros, apenasDefinidos } = require('./prismaErrorTranslator');

const CAMPOS = ['titulo', 'autor', 'isbn', 'categoria', 'quantidadeDisponivel'];

const MENSAGENS = {
  unicidade: { isbn: 'Já existe um livro cadastrado com este ISBN' },
  naoEncontrado: 'Livro não encontrado',
};

function paraEntidade(registro) {
  if (!registro) return null;
  const { id, titulo, autor, isbn, categoria, quantidadeDisponivel } = registro;
  return new Livro({ id, titulo, autor, isbn, categoria, quantidadeDisponivel });
}

class LivroRepository {
  constructor(db) {
    this.db = db;
  }

  async listar() {
    const registros = await this.db.livro.findMany({ orderBy: { id: 'asc' } });
    return registros.map(paraEntidade);
  }

  async buscarPorId(id) {
    return paraEntidade(await this.db.livro.findUnique({ where: { id } }));
  }

  async buscarPorIsbn(isbn) {
    return paraEntidade(await this.db.livro.findUnique({ where: { isbn } }));
  }

  async criar(livro) {
    return comTraducaoDeErros({ unicidade: MENSAGENS.unicidade }, async () =>
      paraEntidade(await this.db.livro.create({ data: apenasDefinidos(livro, CAMPOS) })),
    );
  }

  async atualizar(id, dados) {
    return comTraducaoDeErros(MENSAGENS, async () =>
      paraEntidade(
        await this.db.livro.update({ where: { id }, data: apenasDefinidos(dados, CAMPOS) }),
      ),
    );
  }

  async remover(id) {
    await comTraducaoDeErros(
      {
        naoEncontrado: MENSAGENS.naoEncontrado,
        vinculo: 'Não é possível remover o livro porque ele possui empréstimos registrados',
      },
      () => this.db.livro.delete({ where: { id } }),
    );
  }

  /**
   * Retira um exemplar SOMENTE se ainda houver estoque (UPDATE condicional e
   * atômico). Devolve false quando não havia exemplar, o que impede estoque
   * negativo mesmo com requisições concorrentes.
   */
  async decrementarEstoque(id) {
    const { count } = await this.db.livro.updateMany({
      where: { id, quantidadeDisponivel: { gt: 0 } },
      data: { quantidadeDisponivel: { decrement: 1 } },
    });
    return count === 1;
  }

  /** Incremento atômico. Retorna false se o saldo já atingiu o limite. */
  async incrementarEstoque(id) {
    const { count } = await this.db.livro.updateMany({
      where: { id, quantidadeDisponivel: { lt: ESTOQUE_MAXIMO } },
      data: { quantidadeDisponivel: { increment: 1 } },
    });
    if (count === 1) return true;

    const livro = await this.db.livro.findUnique({ where: { id }, select: { id: true } });
    if (!livro) throw new NotFoundError(MENSAGENS.naoEncontrado);
    return false;
  }
}

module.exports = LivroRepository;
