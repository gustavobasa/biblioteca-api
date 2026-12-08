/**
 * Repository de Livros (persistência com Prisma).
 *
 * Recebe o cliente do banco pelo construtor: pode ser o PrismaClient (Singleton)
 * ou o cliente de uma transação ("tx"). Devolve sempre entidades de domínio,
 * nunca objetos do Prisma.
 */
const Livro = require('../../domain/entities/Livro');
const { comTraducaoDeErros, apenasDefinidos } = require('./prismaErrorTranslator');

const CAMPOS = ['titulo', 'autor', 'isbn', 'categoria', 'quantidadeDisponivel'];

const MENSAGENS = {
  unicidade: { isbn: 'Já existe um livro cadastrado com este ISBN' },
  vinculo: 'Não é possível remover o livro porque ele possui empréstimos registrados',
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
    return comTraducaoDeErros(MENSAGENS, async () =>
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
    await comTraducaoDeErros(MENSAGENS, () => this.db.livro.delete({ where: { id } }));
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

  /** Devolve um exemplar ao estoque (incremento atômico no banco). */
  async incrementarEstoque(id) {
    await comTraducaoDeErros(MENSAGENS, () =>
      this.db.livro.update({
        where: { id },
        data: { quantidadeDisponivel: { increment: 1 } },
      }),
    );
  }
}

module.exports = LivroRepository;
