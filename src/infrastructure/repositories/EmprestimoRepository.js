/**
 * Repository de Empréstimos (persistência com Prisma).
 * Recebe o cliente do banco pelo construtor e devolve entidades de domínio.
 */
const { Emprestimo, StatusEmprestimo } = require('../../domain/entities/Emprestimo');
const { comTraducaoDeErros } = require('./prismaErrorTranslator');

const MENSAGENS = {
  vinculo: 'O livro ou o usuário informado não existe',
  naoEncontrado: 'Empréstimo não encontrado',
};

function paraEntidade(registro) {
  if (!registro) return null;
  const { id, livroId, usuarioId, dataEmprestimo, dataDevolucaoPrevista, dataDevolucao, status } =
    registro;
  return new Emprestimo({
    id,
    livroId,
    usuarioId,
    dataEmprestimo,
    dataDevolucaoPrevista,
    dataDevolucao,
    status,
  });
}

class EmprestimoRepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * @param {{ usuarioId?: number, statusPersistidos?: string[] }} filtros
   */
  async listar({ usuarioId, statusPersistidos } = {}) {
    const registros = await this.db.emprestimo.findMany({
      where: {
        usuarioId,
        status: statusPersistidos ? { in: statusPersistidos } : undefined,
      },
      orderBy: { id: 'asc' },
    });
    return registros.map(paraEntidade);
  }

  async buscarPorId(id) {
    return paraEntidade(await this.db.emprestimo.findUnique({ where: { id } }));
  }

  /** Empréstimos ainda não devolvidos do usuário (ATIVO ou ATRASADO). */
  async listarPendentesPorUsuario(usuarioId) {
    const registros = await this.db.emprestimo.findMany({
      where: { usuarioId, status: { not: StatusEmprestimo.DEVOLVIDO } },
      orderBy: { id: 'asc' },
    });
    return registros.map(paraEntidade);
  }

  async criar(emprestimo) {
    const { livroId, usuarioId, dataEmprestimo, dataDevolucaoPrevista, status } = emprestimo;
    return comTraducaoDeErros(MENSAGENS, async () =>
      paraEntidade(
        await this.db.emprestimo.create({
          data: { livroId, usuarioId, dataEmprestimo, dataDevolucaoPrevista, status },
        }),
      ),
    );
  }

  /**
   * Grava a devolução SOMENTE se o empréstimo ainda não estiver devolvido
   * (UPDATE condicional e atômico). Devolve false quando outra requisição já
   * registrou a devolução, evitando devolver o exemplar duas vezes.
   */
  async registrarDevolucao(emprestimo) {
    const { count } = await this.db.emprestimo.updateMany({
      where: { id: emprestimo.id, status: { not: StatusEmprestimo.DEVOLVIDO } },
      data: { status: StatusEmprestimo.DEVOLVIDO, dataDevolucao: emprestimo.dataDevolucao },
    });
    return count === 1;
  }
}

module.exports = EmprestimoRepository;
