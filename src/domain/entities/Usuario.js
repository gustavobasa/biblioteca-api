const { ValidationError } = require('../../utils/errors');

const TipoUsuario = Object.freeze({
  ALUNO: 'ALUNO',
  PROFESSOR: 'PROFESSOR',
});

/** Regra de negócio: ninguém pode ter mais de 3 empréstimos ativos ao mesmo tempo. */
const LIMITE_EMPRESTIMOS_SIMULTANEOS = 3;

/**
 * Entidade de domínio Usuario (DDD).
 */
class Usuario {
  constructor({ id, nome, matricula, email, tipo }) {
    if (!nome || !matricula || !email) {
      throw new ValidationError('Nome, matrícula e e-mail são obrigatórios');
    }
    if (!Object.values(TipoUsuario).includes(tipo)) {
      throw new ValidationError(
        `Tipo de usuário inválido. Use: ${Object.values(TipoUsuario).join(', ')}`,
      );
    }

    this.id = id;
    this.nome = nome;
    this.matricula = matricula;
    this.email = email;
    this.tipo = tipo;
  }

  isProfessor() {
    return this.tipo === TipoUsuario.PROFESSOR;
  }

  /** Recebe quantos empréstimos ativos o usuário já tem e diz se pode pegar mais um. */
  podePegarMaisLivros(quantidadeEmprestimosAtivos) {
    return quantidadeEmprestimosAtivos < LIMITE_EMPRESTIMOS_SIMULTANEOS;
  }
}

module.exports = { Usuario, TipoUsuario, LIMITE_EMPRESTIMOS_SIMULTANEOS };
