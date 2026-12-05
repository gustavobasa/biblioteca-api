/**
 * Padrão GoF: FACTORY METHOD
 *
 * Problema: criar um empréstimo depende do tipo de usuário (aluno ou
 * professor), porque cada um tem um prazo diferente. Sem o padrão, o service
 * teria que saber qual estratégia de prazo usar e montar o objeto sozinho.
 *
 * Solução:
 *  - EmprestimoFactory (Creator) define o passo a passo de criar um empréstimo
 *    no método criar(), mas deixa a escolha do prazo para o método-fábrica
 *    criarPrazoStrategy().
 *  - EmprestimoAlunoFactory e EmprestimoProfessorFactory (Concrete Creators)
 *    sobrescrevem criarPrazoStrategy() e devolvem a Strategy certa.
 *  - EmprestimoFactory.paraUsuario(usuario) escolhe a fábrica pelo tipo.
 *
 * Para criar um novo tipo de usuário (ex.: FUNCIONARIO), basta criar uma nova
 * fábrica e registrá-la em FABRICAS_POR_TIPO, sem alterar as outras (Open/Closed).
 */
const { Emprestimo, StatusEmprestimo } = require('../entities/Emprestimo');
const { TipoUsuario } = require('../entities/Usuario');
const PrazoAlunoStrategy = require('../strategies/PrazoAlunoStrategy');
const PrazoProfessorStrategy = require('../strategies/PrazoProfessorStrategy');
const { ValidationError } = require('../../utils/errors');

class EmprestimoFactory {
  /** Método-fábrica: cada subclasse decide qual Strategy de prazo usar. */
  criarPrazoStrategy() {
    throw new Error('As subclasses de EmprestimoFactory devem implementar criarPrazoStrategy()');
  }

  criar({ livro, usuario, dataEmprestimo = new Date() }) {
    const prazoStrategy = this.criarPrazoStrategy();

    return new Emprestimo({
      livroId: livro.id,
      usuarioId: usuario.id,
      dataEmprestimo,
      dataDevolucaoPrevista: prazoStrategy.calcularDataDevolucao(dataEmprestimo),
      status: StatusEmprestimo.ATIVO,
    });
  }

  /** Devolve a fábrica certa para o tipo do usuário. */
  static paraUsuario(usuario) {
    const Fabrica = FABRICAS_POR_TIPO[usuario.tipo];
    if (!Fabrica) {
      throw new ValidationError(`Não existe regra de empréstimo para o tipo "${usuario.tipo}"`);
    }
    return new Fabrica();
  }
}

class EmprestimoAlunoFactory extends EmprestimoFactory {
  criarPrazoStrategy() {
    return new PrazoAlunoStrategy();
  }
}

class EmprestimoProfessorFactory extends EmprestimoFactory {
  criarPrazoStrategy() {
    return new PrazoProfessorStrategy();
  }
}

const FABRICAS_POR_TIPO = {
  [TipoUsuario.ALUNO]: EmprestimoAlunoFactory,
  [TipoUsuario.PROFESSOR]: EmprestimoProfessorFactory,
};

module.exports = { EmprestimoFactory, EmprestimoAlunoFactory, EmprestimoProfessorFactory };
