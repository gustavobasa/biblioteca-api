const { BusinessRuleError, ValidationError } = require('../../utils/errors');

const StatusEmprestimo = Object.freeze({
  ATIVO: 'ATIVO',
  DEVOLVIDO: 'DEVOLVIDO',
  ATRASADO: 'ATRASADO',
});

/**
 * Entidade de domínio Emprestimo (DDD).
 *
 * Normalmente não é criada direto com "new": use a EmprestimoFactory,
 * que já calcula a data de devolução prevista conforme o tipo de usuário.
 */
class Emprestimo {
  constructor({
    id,
    livroId,
    usuarioId,
    dataEmprestimo = new Date(),
    dataDevolucaoPrevista,
    dataDevolucao = null,
    status = StatusEmprestimo.ATIVO,
  }) {
    if (!livroId || !usuarioId) {
      throw new ValidationError('O empréstimo precisa de um livro e de um usuário');
    }
    if (!dataDevolucaoPrevista) {
      throw new ValidationError('A data de devolução prevista é obrigatória');
    }

    this.id = id;
    this.livroId = livroId;
    this.usuarioId = usuarioId;
    this.dataEmprestimo = new Date(dataEmprestimo);
    this.dataDevolucaoPrevista = new Date(dataDevolucaoPrevista);
    this.dataDevolucao = dataDevolucao ? new Date(dataDevolucao) : null;
    this.status = status;
  }

  estaDevolvido() {
    return this.status === StatusEmprestimo.DEVOLVIDO;
  }

  /** Está atrasado se ainda não foi devolvido e a data prevista já passou. */
  estaAtrasado(hoje = new Date()) {
    return !this.estaDevolvido() && hoje > this.dataDevolucaoPrevista;
  }

  /** Recalcula o status de um empréstimo pendente sem alterar os devolvidos. */
  atualizarStatus(hoje = new Date()) {
    if (!this.estaDevolvido()) {
      this.status = this.estaAtrasado(hoje) ? StatusEmprestimo.ATRASADO : StatusEmprestimo.ATIVO;
    }
    return this.status;
  }

  devolver(dataDevolucao = new Date()) {
    if (this.estaDevolvido()) {
      throw new BusinessRuleError('Este empréstimo já foi devolvido');
    }
    this.dataDevolucao = new Date(dataDevolucao);
    this.status = StatusEmprestimo.DEVOLVIDO;
  }
}

module.exports = { Emprestimo, StatusEmprestimo };
