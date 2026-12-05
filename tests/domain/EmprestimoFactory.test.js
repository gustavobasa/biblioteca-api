const {
  EmprestimoFactory,
  EmprestimoAlunoFactory,
  EmprestimoProfessorFactory,
} = require('../../src/domain/factories/EmprestimoFactory');
const { StatusEmprestimo } = require('../../src/domain/entities/Emprestimo');
const { ValidationError } = require('../../src/utils/errors');

describe('EmprestimoFactory (Factory Method)', () => {
  const livro = { id: 10 };
  const aluno = { id: 1, tipo: 'ALUNO' };
  const professor = { id: 2, tipo: 'PROFESSOR' };
  const dataEmprestimo = new Date('2026-12-01T10:00:00.000Z');

  it('escolhe a fábrica de aluno para usuários ALUNO', () => {
    expect(EmprestimoFactory.paraUsuario(aluno)).toBeInstanceOf(EmprestimoAlunoFactory);
  });

  it('escolhe a fábrica de professor para usuários PROFESSOR', () => {
    expect(EmprestimoFactory.paraUsuario(professor)).toBeInstanceOf(EmprestimoProfessorFactory);
  });

  it('cria empréstimo de aluno ATIVO com 7 dias de prazo', () => {
    const emprestimo = EmprestimoFactory.paraUsuario(aluno).criar({
      livro,
      usuario: aluno,
      dataEmprestimo,
    });

    expect(emprestimo.livroId).toBe(10);
    expect(emprestimo.usuarioId).toBe(1);
    expect(emprestimo.status).toBe(StatusEmprestimo.ATIVO);
    expect(emprestimo.dataDevolucaoPrevista).toEqual(new Date('2026-12-08T10:00:00.000Z'));
  });

  it('cria empréstimo de professor com 14 dias de prazo', () => {
    const emprestimo = EmprestimoFactory.paraUsuario(professor).criar({
      livro,
      usuario: professor,
      dataEmprestimo,
    });

    expect(emprestimo.dataDevolucaoPrevista).toEqual(new Date('2026-12-15T10:00:00.000Z'));
  });

  it('lança ValidationError para tipo de usuário desconhecido', () => {
    expect(() => EmprestimoFactory.paraUsuario({ id: 3, tipo: 'VISITANTE' })).toThrow(
      ValidationError,
    );
  });

  it('a fábrica base não pode criar empréstimo sem definir a estratégia', () => {
    expect(() => new EmprestimoFactory().criar({ livro, usuario: aluno })).toThrow();
  });
});
