/**
 * Testes unitários dos repositories.
 *
 * O cliente do Prisma é um MOCK: verificamos as consultas montadas, o
 * mapeamento para entidades de domínio e a tradução dos erros do ORM.
 */
const LivroRepository = require('../../src/infrastructure/repositories/LivroRepository');
const UsuarioRepository = require('../../src/infrastructure/repositories/UsuarioRepository');
const EmprestimoRepository = require('../../src/infrastructure/repositories/EmprestimoRepository');
const {
  traduzirErroPrisma,
} = require('../../src/infrastructure/repositories/prismaErrorTranslator');
const Livro = require('../../src/domain/entities/Livro');
const { Usuario } = require('../../src/domain/entities/Usuario');
const { Emprestimo } = require('../../src/domain/entities/Emprestimo');
const { BusinessRuleError, NotFoundError } = require('../../src/utils/errors');

const delegateMock = () => ({
  findMany: jest.fn(),
  findUnique: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  updateMany: jest.fn(),
  delete: jest.fn(),
});

const erroPrisma = (code, meta) => Object.assign(new Error(`erro interno ${code}`), { code, meta });

const registroLivro = {
  id: 1,
  titulo: 'Dom Casmurro',
  autor: 'Machado de Assis',
  isbn: '9788535910663',
  categoria: null,
  quantidadeDisponivel: 3,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('prismaErrorTranslator', () => {
  const mensagens = {
    unicidade: { isbn: 'ISBN repetido' },
    vinculo: 'Possui vínculos',
    naoEncontrado: 'Não encontrado',
  };

  it('P2002 com target em array -> BusinessRuleError com a mensagem do campo', () => {
    const erro = traduzirErroPrisma(erroPrisma('P2002', { target: ['isbn'] }), mensagens);
    expect(erro).toBeInstanceOf(BusinessRuleError);
    expect(erro.message).toBe('ISBN repetido');
  });

  it('P2002 com target em string (nome do índice) também é reconhecido', () => {
    const erro = traduzirErroPrisma(erroPrisma('P2002', { target: 'Livro_isbn_key' }), mensagens);
    expect(erro.message).toBe('ISBN repetido');
  });

  it('P2002 de campo desconhecido -> mensagem genérica, sem detalhes do ORM', () => {
    const erro = traduzirErroPrisma(erroPrisma('P2002'), mensagens);
    expect(erro).toBeInstanceOf(BusinessRuleError);
    expect(erro.message).not.toMatch(/P2002/);
  });

  it('P2003 -> BusinessRuleError (integridade referencial)', () => {
    const erro = traduzirErroPrisma(erroPrisma('P2003'), mensagens);
    expect(erro).toBeInstanceOf(BusinessRuleError);
    expect(erro.message).toBe('Possui vínculos');
  });

  it('P2025 -> NotFoundError', () => {
    expect(traduzirErroPrisma(erroPrisma('P2025'), mensagens)).toBeInstanceOf(NotFoundError);
  });

  it.each(['P2002', 'P2003', 'P2025'])(
    'propaga %s quando a operação não prevê esse erro',
    (code) => {
      const original = erroPrisma(code);
      expect(traduzirErroPrisma(original)).toBe(original);
    },
  );

  it('erros desconhecidos são repassados sem alteração', () => {
    const original = new Error('falha de conexão');
    expect(traduzirErroPrisma(original, mensagens)).toBe(original);
  });
});

describe('LivroRepository', () => {
  let db;
  let repositorio;

  beforeEach(() => {
    db = { livro: delegateMock() };
    repositorio = new LivroRepository(db);
  });

  it('listar devolve entidades Livro sem campos internos do banco', async () => {
    db.livro.findMany.mockResolvedValue([registroLivro]);

    const [livro] = await repositorio.listar();

    expect(livro).toBeInstanceOf(Livro);
    expect(livro).not.toHaveProperty('createdAt');
    expect(db.livro.findMany).toHaveBeenCalledWith({ orderBy: { id: 'asc' } });
  });

  it('buscarPorId e buscarPorIsbn devolvem null quando não encontram', async () => {
    db.livro.findUnique.mockResolvedValue(null);

    await expect(repositorio.buscarPorId(1)).resolves.toBeNull();
    await expect(repositorio.buscarPorIsbn('123')).resolves.toBeNull();
    expect(db.livro.findUnique).toHaveBeenCalledWith({ where: { isbn: '123' } });
  });

  it('criar grava apenas os campos persistíveis', async () => {
    db.livro.create.mockResolvedValue(registroLivro);
    const novo = new Livro({ ...registroLivro, id: undefined, categoria: undefined });

    await expect(repositorio.criar(novo)).resolves.toBeInstanceOf(Livro);
    expect(db.livro.create).toHaveBeenCalledWith({
      data: {
        titulo: 'Dom Casmurro',
        autor: 'Machado de Assis',
        isbn: '9788535910663',
        quantidadeDisponivel: 3,
      },
    });
  });

  it('criar traduz ISBN duplicado (P2002)', async () => {
    db.livro.create.mockRejectedValue(erroPrisma('P2002', { target: ['isbn'] }));

    await expect(repositorio.criar(registroLivro)).rejects.toThrow(/ISBN/);
  });

  it('atualizar envia só os campos informados', async () => {
    db.livro.update.mockResolvedValue({ ...registroLivro, quantidadeDisponivel: 5 });

    const livro = await repositorio.atualizar(1, { quantidadeDisponivel: 5 });

    expect(db.livro.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { quantidadeDisponivel: 5 },
    });
    expect(livro.quantidadeDisponivel).toBe(5);
  });

  it('atualizar de id inexistente (P2025) -> NotFoundError', async () => {
    db.livro.update.mockRejectedValue(erroPrisma('P2025'));

    await expect(repositorio.atualizar(9, { titulo: 'X' })).rejects.toThrow(NotFoundError);
  });

  it('remover com empréstimos vinculados (P2003) -> BusinessRuleError', async () => {
    db.livro.delete.mockRejectedValue(erroPrisma('P2003'));

    await expect(repositorio.remover(1)).rejects.toThrow(BusinessRuleError);
  });

  it('remover executa o delete pelo id', async () => {
    db.livro.delete.mockResolvedValue(registroLivro);

    await repositorio.remover(1);

    expect(db.livro.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('decrementarEstoque usa UPDATE condicional (só se houver estoque)', async () => {
    db.livro.updateMany.mockResolvedValue({ count: 1 });

    await expect(repositorio.decrementarEstoque(1)).resolves.toBe(true);
    expect(db.livro.updateMany).toHaveBeenCalledWith({
      where: { id: 1, quantidadeDisponivel: { gt: 0 } },
      data: { quantidadeDisponivel: { decrement: 1 } },
    });
  });

  it('decrementarEstoque devolve false quando não havia exemplar', async () => {
    db.livro.updateMany.mockResolvedValue({ count: 0 });

    await expect(repositorio.decrementarEstoque(1)).resolves.toBe(false);
  });

  it('incrementarEstoque usa incremento atômico abaixo do limite máximo', async () => {
    db.livro.updateMany.mockResolvedValue({ count: 1 });

    await expect(repositorio.incrementarEstoque(1)).resolves.toBe(true);
    expect(db.livro.updateMany).toHaveBeenCalledWith({
      where: { id: 1, quantidadeDisponivel: { lt: 2147483647 } },
      data: { quantidadeDisponivel: { increment: 1 } },
    });
    expect(db.livro.findUnique).not.toHaveBeenCalled();
  });

  it('incrementarEstoque devolve false quando o livro existe e o saldo não pode aumentar', async () => {
    db.livro.updateMany.mockResolvedValue({ count: 0 });
    db.livro.findUnique.mockResolvedValue({ id: 1 });

    await expect(repositorio.incrementarEstoque(1)).resolves.toBe(false);
    expect(db.livro.findUnique).toHaveBeenCalledWith({ where: { id: 1 }, select: { id: true } });
  });

  it('incrementarEstoque distingue saldo no limite de livro inexistente', async () => {
    db.livro.updateMany.mockResolvedValue({ count: 0 });
    db.livro.findUnique.mockResolvedValue(null);

    await expect(repositorio.incrementarEstoque(9)).rejects.toThrow(NotFoundError);
  });

  it('incrementarEstoque propaga falhas inesperadas de escrita', async () => {
    const falha = erroPrisma('P2003');
    db.livro.updateMany.mockRejectedValue(falha);

    await expect(repositorio.incrementarEstoque(1)).rejects.toBe(falha);
  });
});

describe('UsuarioRepository', () => {
  const registroUsuario = {
    id: 1,
    nome: 'Ana',
    matricula: '2024001',
    email: 'ana@x.com',
    tipo: 'ALUNO',
    createdAt: new Date(),
  };
  let db;
  let repositorio;

  beforeEach(() => {
    db = { usuario: delegateMock() };
    repositorio = new UsuarioRepository(db);
  });

  it('listar, buscarPorId, buscarPorMatricula e buscarPorEmail mapeiam para Usuario', async () => {
    db.usuario.findMany.mockResolvedValue([registroUsuario]);
    db.usuario.findUnique.mockResolvedValue(registroUsuario);

    expect((await repositorio.listar())[0]).toBeInstanceOf(Usuario);
    expect(await repositorio.buscarPorId(1)).toBeInstanceOf(Usuario);
    expect(await repositorio.buscarPorMatricula('2024001')).toBeInstanceOf(Usuario);
    expect(await repositorio.buscarPorEmail('ana@x.com')).not.toHaveProperty('createdAt');
    expect(db.usuario.findUnique).toHaveBeenCalledWith({ where: { matricula: '2024001' } });
    expect(db.usuario.findUnique).toHaveBeenCalledWith({ where: { email: 'ana@x.com' } });
  });

  it('criar e atualizar gravam os campos informados', async () => {
    db.usuario.create.mockResolvedValue(registroUsuario);
    db.usuario.update.mockResolvedValue({ ...registroUsuario, tipo: 'PROFESSOR' });

    await repositorio.criar(new Usuario(registroUsuario));
    const atualizado = await repositorio.atualizar(1, { tipo: 'PROFESSOR' });

    expect(db.usuario.create).toHaveBeenCalledWith({
      data: { nome: 'Ana', matricula: '2024001', email: 'ana@x.com', tipo: 'ALUNO' },
    });
    expect(db.usuario.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { tipo: 'PROFESSOR' },
    });
    expect(atualizado.tipo).toBe('PROFESSOR');
  });

  it.each([
    ['matricula', /matrícula/],
    ['email', /e-mail/],
  ])('traduz unicidade de %s (P2002)', async (campo, mensagem) => {
    db.usuario.create.mockRejectedValue(erroPrisma('P2002', { target: [campo] }));

    await expect(repositorio.criar(registroUsuario)).rejects.toThrow(mensagem);
  });

  it('remover com empréstimos vinculados (P2003) -> BusinessRuleError', async () => {
    db.usuario.delete.mockRejectedValue(erroPrisma('P2003'));

    await expect(repositorio.remover(1)).rejects.toThrow(BusinessRuleError);
  });
});

describe('EmprestimoRepository', () => {
  const registroEmprestimo = {
    id: 5,
    livroId: 1,
    usuarioId: 2,
    dataEmprestimo: new Date('2026-12-01T00:00:00Z'),
    dataDevolucaoPrevista: new Date('2026-12-08T00:00:00Z'),
    dataDevolucao: null,
    status: 'ATIVO',
    createdAt: new Date(),
  };
  let db;
  let repositorio;

  beforeEach(() => {
    db = { emprestimo: delegateMock() };
    repositorio = new EmprestimoRepository(db);
  });

  it('listar aplica os filtros de usuário e status persistidos', async () => {
    db.emprestimo.findMany.mockResolvedValue([registroEmprestimo]);

    const [emprestimo] = await repositorio.listar({ usuarioId: 2, statusPersistidos: ['ATIVO'] });

    expect(emprestimo).toBeInstanceOf(Emprestimo);
    expect(db.emprestimo.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 2, status: { in: ['ATIVO'] } },
      orderBy: { id: 'asc' },
    });
  });

  it('listar sem filtros não restringe a consulta', async () => {
    db.emprestimo.findMany.mockResolvedValue([]);

    await repositorio.listar();

    expect(db.emprestimo.findMany).toHaveBeenCalledWith({
      where: { usuarioId: undefined, status: undefined },
      orderBy: { id: 'asc' },
    });
  });

  it('buscarPorId devolve null quando não encontra', async () => {
    db.emprestimo.findUnique.mockResolvedValue(null);

    await expect(repositorio.buscarPorId(5)).resolves.toBeNull();
  });

  it('listarPendentesPorUsuario busca os não devolvidos', async () => {
    db.emprestimo.findMany.mockResolvedValue([registroEmprestimo]);

    await repositorio.listarPendentesPorUsuario(2);

    expect(db.emprestimo.findMany).toHaveBeenCalledWith({
      where: { usuarioId: 2, status: { not: 'DEVOLVIDO' } },
      orderBy: { id: 'asc' },
    });
  });

  it('criar grava o empréstimo e devolve a entidade', async () => {
    db.emprestimo.create.mockResolvedValue(registroEmprestimo);
    const novo = new Emprestimo({ ...registroEmprestimo, id: undefined });

    const salvo = await repositorio.criar(novo);

    expect(salvo.id).toBe(5);
    expect(db.emprestimo.create).toHaveBeenCalledWith({
      data: {
        livroId: 1,
        usuarioId: 2,
        dataEmprestimo: registroEmprestimo.dataEmprestimo,
        dataDevolucaoPrevista: registroEmprestimo.dataDevolucaoPrevista,
        status: 'ATIVO',
      },
    });
  });

  it('propaga P2003 na inserção, pois o serviço já verifica livro e usuário dentro da transação', async () => {
    const falha = erroPrisma('P2003');
    db.emprestimo.create.mockRejectedValue(falha);

    await expect(repositorio.criar(registroEmprestimo)).rejects.toBe(falha);
  });

  it('registrarDevolucao usa UPDATE condicional (só se ainda não devolvido)', async () => {
    db.emprestimo.updateMany.mockResolvedValue({ count: 1 });
    const dataDevolucao = new Date('2026-12-05T00:00:00Z');

    await expect(repositorio.registrarDevolucao({ id: 5, dataDevolucao })).resolves.toBe(true);
    expect(db.emprestimo.updateMany).toHaveBeenCalledWith({
      where: { id: 5, status: { not: 'DEVOLVIDO' } },
      data: { status: 'DEVOLVIDO', dataDevolucao },
    });
  });

  it('registrarDevolucao devolve false se já estava devolvido', async () => {
    db.emprestimo.updateMany.mockResolvedValue({ count: 0 });

    await expect(repositorio.registrarDevolucao({ id: 5 })).resolves.toBe(false);
  });
});
