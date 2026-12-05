const PrazoStrategy = require('../../src/domain/strategies/PrazoStrategy');
const PrazoAlunoStrategy = require('../../src/domain/strategies/PrazoAlunoStrategy');
const PrazoProfessorStrategy = require('../../src/domain/strategies/PrazoProfessorStrategy');

describe('Strategy de prazo de devolução', () => {
  const dataEmprestimo = new Date('2026-12-01T10:00:00.000Z');

  it('dá 7 dias de prazo para aluno', () => {
    const data = new PrazoAlunoStrategy().calcularDataDevolucao(dataEmprestimo);
    expect(data).toEqual(new Date('2026-12-08T10:00:00.000Z'));
  });

  it('dá 14 dias de prazo para professor', () => {
    const data = new PrazoProfessorStrategy().calcularDataDevolucao(dataEmprestimo);
    expect(data).toEqual(new Date('2026-12-15T10:00:00.000Z'));
  });

  it('professor tem prazo maior que aluno (regra de negócio)', () => {
    const aluno = new PrazoAlunoStrategy().calcularDataDevolucao(dataEmprestimo);
    const professor = new PrazoProfessorStrategy().calcularDataDevolucao(dataEmprestimo);
    expect(professor.getTime()).toBeGreaterThan(aluno.getTime());
  });

  it('não altera a data de empréstimo recebida', () => {
    const original = new Date(dataEmprestimo);
    new PrazoAlunoStrategy().calcularDataDevolucao(original);
    expect(original).toEqual(dataEmprestimo);
  });

  it('a classe base não pode ser usada sem definir o prazo', () => {
    expect(() => new PrazoStrategy().calcularDataDevolucao(dataEmprestimo)).toThrow();
  });
});
