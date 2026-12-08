/**
 * Caso de uso: empréstimo e devolução de livros.
 *
 * Dependências recebidas pelo construtor (DIP): repositories, o gerenciador
 * de transações e um relógio (permite testar datas sem depender do "agora").
 *
 * Reutiliza o domínio:
 *  - Usuario.podePegarMaisLivros()  -> limite de 3 empréstimos simultâneos
 *  - Emprestimo.estaAtrasado()      -> atraso calculado pela data prevista
 *  - Livro.retirarExemplar()        -> regra de disponibilidade
 *  - EmprestimoFactory (Factory Method) + PrazoStrategy (Strategy) -> prazo
 *
 * Empréstimo e devolução rodam numa única transação: o estoque e o
 * empréstimo são gravados juntos ou nenhum dos dois é gravado.
 */
const { StatusEmprestimo } = require('../../domain/entities/Emprestimo');
const { LIMITE_EMPRESTIMOS_SIMULTANEOS } = require('../../domain/entities/Usuario');
const { EmprestimoFactory } = require('../../domain/factories/EmprestimoFactory');
const { NotFoundError, BusinessRuleError } = require('../../utils/errors');

/**
 * O status ATRASADO é calculado pela data prevista, então um empréstimo
 * gravado como ATIVO pode estar atrasado. Por isso os filtros ATIVO e
 * ATRASADO buscam todos os não devolvidos e o filtro final é feito em memória.
 */
const STATUS_PERSISTIDOS_POR_FILTRO = Object.freeze({
  [StatusEmprestimo.ATIVO]: [StatusEmprestimo.ATIVO, StatusEmprestimo.ATRASADO],
  [StatusEmprestimo.ATRASADO]: [StatusEmprestimo.ATIVO, StatusEmprestimo.ATRASADO],
  [StatusEmprestimo.DEVOLVIDO]: [StatusEmprestimo.DEVOLVIDO],
});

class EmprestimoService {
  constructor({
    emprestimoRepository,
    livroRepository,
    usuarioRepository,
    transactionManager,
    relogio = () => new Date(),
  }) {
    this.emprestimoRepository = emprestimoRepository;
    this.livroRepository = livroRepository;
    this.usuarioRepository = usuarioRepository;
    this.transactionManager = transactionManager;
    this.relogio = relogio;
  }

  async listar({ status, usuarioId } = {}) {
    const agora = this.relogio();
    const emprestimos = await this.emprestimoRepository.listar({
      usuarioId,
      statusPersistidos: STATUS_PERSISTIDOS_POR_FILTRO[status],
    });
    emprestimos.forEach((emprestimo) => emprestimo.atualizarStatus(agora));
    return status ? emprestimos.filter((emprestimo) => emprestimo.status === status) : emprestimos;
  }

  async buscarPorId(id) {
    const emprestimo = await this.emprestimoRepository.buscarPorId(id);
    if (!emprestimo) throw new NotFoundError('Empréstimo não encontrado');
    emprestimo.atualizarStatus(this.relogio());
    return emprestimo;
  }

  async emprestar({ livroId, usuarioId }) {
    const agora = this.relogio();

    return this.transactionManager.executar(
      async ({ livroRepository, usuarioRepository, emprestimoRepository }) => {
        const usuario = await usuarioRepository.buscarPorId(usuarioId);
        if (!usuario) throw new NotFoundError('Usuário não encontrado');

        const livro = await livroRepository.buscarPorId(livroId);
        if (!livro) throw new NotFoundError('Livro não encontrado');

        const pendentes = await emprestimoRepository.listarPendentesPorUsuario(usuario.id);
        this.#garantirQueUsuarioPodeEmprestar(usuario, pendentes, agora);

        livro.retirarExemplar(); // regra de domínio: exige exemplar disponível
        const exemplarReservado = await livroRepository.decrementarEstoque(livro.id);
        if (!exemplarReservado) {
          throw new BusinessRuleError(`Não há exemplares disponíveis do livro "${livro.titulo}"`);
        }

        const emprestimo = EmprestimoFactory.paraUsuario(usuario).criar({
          livro,
          usuario,
          dataEmprestimo: agora,
        });
        return emprestimoRepository.criar(emprestimo);
      },
    );
  }

  async devolver(id) {
    const agora = this.relogio();

    return this.transactionManager.executar(async ({ livroRepository, emprestimoRepository }) => {
      const emprestimo = await emprestimoRepository.buscarPorId(id);
      if (!emprestimo) throw new NotFoundError('Empréstimo não encontrado');

      emprestimo.devolver(agora); // regra de domínio: bloqueia devolução duplicada
      const devolucaoRegistrada = await emprestimoRepository.registrarDevolucao(emprestimo);
      if (!devolucaoRegistrada) {
        throw new BusinessRuleError('Este empréstimo já foi devolvido');
      }

      await livroRepository.incrementarEstoque(emprestimo.livroId);
      return emprestimo;
    });
  }

  #garantirQueUsuarioPodeEmprestar(usuario, pendentes, agora) {
    if (pendentes.some((emprestimo) => emprestimo.estaAtrasado(agora))) {
      throw new BusinessRuleError(
        'O usuário possui empréstimo em atraso e não pode realizar novos empréstimos',
      );
    }
    if (!usuario.podePegarMaisLivros(pendentes.length)) {
      throw new BusinessRuleError(
        `O usuário atingiu o limite de ${LIMITE_EMPRESTIMOS_SIMULTANEOS} empréstimos simultâneos`,
      );
    }
  }
}

module.exports = EmprestimoService;
