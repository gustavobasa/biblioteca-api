const Livro = require('../../src/domain/entities/Livro');
const { Usuario } = require('../../src/domain/entities/Usuario');
const { Emprestimo, StatusEmprestimo } = require('../../src/domain/entities/Emprestimo');
const { BusinessRuleError, ValidationError } = require('../../src/utils/errors');

describe('Entidade Livro', () => {
  const dados = { id: 1, titulo: 'Clean Code', autor: 'Robert C. Martin', isbn: '9780132350884' };

  it('retira e devolve exemplares atualizando a quantidade', () => {
    const livro = new Livro({ ...dados, quantidadeDisponivel: 1 });
    livro.retirarExemplar();
    expect(livro.quantidadeDisponivel).toBe(0);
    livro.devolverExemplar();
    expect(livro.quantidadeDisponivel).toBe(1);
  });

  it('não permite emprestar livro sem exemplares', () => {
    const livro = new Livro({ ...dados, quantidadeDisponivel: 0 });
    expect(livro.temExemplarDisponivel()).toBe(false);
    expect(() => livro.retirarExemplar()).toThrow(BusinessRuleError);
  });

  it('exige título, autor e ISBN', () => {
    expect(() => new Livro({ titulo: 'Sem autor' })).toThrow(ValidationError);
  });

  it('não aceita quantidade negativa', () => {
    expect(() => new Livro({ ...dados, quantidadeDisponivel: -1 })).toThrow(ValidationError);
  });

  it.each([0, 2147483647])('aceita o estoque inteiro de %i', (quantidadeDisponivel) => {
    expect(new Livro({ ...dados, quantidadeDisponivel }).quantidadeDisponivel).toBe(
      quantidadeDisponivel,
    );
  });

  it.each([1.5, 2147483648])('rejeita o estoque inválido de %s', (quantidadeDisponivel) => {
    expect(() => new Livro({ ...dados, quantidadeDisponivel })).toThrow(ValidationError);
  });

  it('protege o estoque máximo ao devolver um exemplar', () => {
    const livro = new Livro({ ...dados, quantidadeDisponivel: 2147483647 });
    expect(() => livro.devolverExemplar()).toThrow(BusinessRuleError);
    expect(livro.quantidadeDisponivel).toBe(2147483647);
  });
});

describe('Entidade Usuario', () => {
  const dados = { id: 1, nome: 'Ana', matricula: '2024001', email: 'ana@exemplo.com' };

  it('identifica professor', () => {
    expect(new Usuario({ ...dados, tipo: 'PROFESSOR' }).isProfessor()).toBe(true);
    expect(new Usuario({ ...dados, tipo: 'ALUNO' }).isProfessor()).toBe(false);
  });

  it('permite no máximo 3 empréstimos simultâneos', () => {
    const usuario = new Usuario({ ...dados, tipo: 'ALUNO' });
    expect(usuario.podePegarMaisLivros(2)).toBe(true);
    expect(usuario.podePegarMaisLivros(3)).toBe(false);
  });

  it('rejeita tipo inválido', () => {
    expect(() => new Usuario({ ...dados, tipo: 'VISITANTE' })).toThrow(ValidationError);
  });
});

describe('Entidade Emprestimo', () => {
  const criar = () =>
    new Emprestimo({
      id: 1,
      livroId: 1,
      usuarioId: 1,
      dataEmprestimo: '2026-12-01T10:00:00.000Z',
      dataDevolucaoPrevista: '2026-12-08T10:00:00.000Z',
    });

  it('fica atrasado depois da data prevista', () => {
    const emprestimo = criar();
    expect(emprestimo.estaAtrasado(new Date('2026-12-07T10:00:00.000Z'))).toBe(false);
    expect(emprestimo.estaAtrasado(new Date('2026-12-09T10:00:00.000Z'))).toBe(true);
    expect(emprestimo.atualizarStatus(new Date('2026-12-09T10:00:00.000Z'))).toBe(
      StatusEmprestimo.ATRASADO,
    );
  });

  it('recalcula o status pendente a partir do prazo, inclusive no instante exato', () => {
    const emprestimo = criar();
    const prazo = emprestimo.dataDevolucaoPrevista.getTime();
    expect(emprestimo.atualizarStatus(new Date(prazo + 1))).toBe(StatusEmprestimo.ATRASADO);
    expect(emprestimo.atualizarStatus(new Date(prazo))).toBe(StatusEmprestimo.ATIVO);
    expect(emprestimo.atualizarStatus(new Date(prazo - 1))).toBe(StatusEmprestimo.ATIVO);
    emprestimo.devolver(new Date(prazo));
    expect(emprestimo.atualizarStatus(new Date(prazo + 1))).toBe(StatusEmprestimo.DEVOLVIDO);
  });

  it('ao devolver muda o status para DEVOLVIDO e registra a data', () => {
    const emprestimo = criar();
    emprestimo.devolver(new Date('2026-12-05T10:00:00.000Z'));
    expect(emprestimo.status).toBe(StatusEmprestimo.DEVOLVIDO);
    expect(emprestimo.dataDevolucao).toEqual(new Date('2026-12-05T10:00:00.000Z'));
    expect(emprestimo.estaAtrasado(new Date('2027-01-01'))).toBe(false);
  });

  it('não permite devolver duas vezes', () => {
    const emprestimo = criar();
    emprestimo.devolver();
    expect(() => emprestimo.devolver()).toThrow(BusinessRuleError);
  });

  it('exige livro, usuário e data prevista', () => {
    expect(() => new Emprestimo({ livroId: 1 })).toThrow(ValidationError);
    expect(() => new Emprestimo({ livroId: 1, usuarioId: 1 })).toThrow(ValidationError);
  });
});
