/**
 * Testes de integração: API completa (rotas -> controllers -> services ->
 * repositories -> Prisma -> SQLite real).
 *
 * Usa um banco SQLite TEMPORÁRIO criado com "prisma migrate deploy" em uma
 * pasta do sistema; o banco de desenvolvimento (prisma/dev.db) não é tocado.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const request = require('supertest');

const RAIZ = path.join(__dirname, '..', '..');
const PRISMA_CLI = path.join(RAIZ, 'node_modules', '.bin', 'prisma');

const pastaTemporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'biblioteca-api-test-'));
const urlOriginal = process.env.DATABASE_URL;
process.env.DATABASE_URL = `file:${path.join(pastaTemporaria, 'test.db')}`;

const createApp = require('../../src/app');
const buildContainer = require('../../src/container');
const PrismaClientSingleton = require('../../src/infrastructure/database/prismaClient');
const PrismaTransactionManager = require('../../src/infrastructure/database/PrismaTransactionManager');
const LivroRepository = require('../../src/infrastructure/repositories/LivroRepository');
const UsuarioRepository = require('../../src/infrastructure/repositories/UsuarioRepository');
const EmprestimoRepository = require('../../src/infrastructure/repositories/EmprestimoRepository');
const EmprestimoService = require('../../src/application/useCases/EmprestimoService');

jest.setTimeout(30000);

const DIA = 24 * 60 * 60 * 1000;

describe('Integração com SQLite', () => {
  let prisma;
  let app;
  let sequencia = 0;

  beforeAll(() => {
    // Trava de segurança: os testes apagam dados, então só rodam no banco temporário.
    if (!process.env.DATABASE_URL.includes(pastaTemporaria)) {
      throw new Error('Os testes de integração só podem rodar no banco temporário');
    }
    execFileSync(PRISMA_CLI, ['migrate', 'deploy'], {
      cwd: RAIZ,
      env: { ...process.env },
      stdio: 'pipe',
    });
    prisma = PrismaClientSingleton.getInstance();
    app = createApp(buildContainer());
  });

  afterAll(async () => {
    await PrismaClientSingleton.disconnect();
    fs.rmSync(pastaTemporaria, { recursive: true, force: true });
    if (urlOriginal === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = urlOriginal;
  });

  beforeEach(async () => {
    await prisma.emprestimo.deleteMany();
    await prisma.livro.deleteMany();
    await prisma.usuario.deleteMany();
  });

  const criarLivro = async (quantidadeDisponivel) => {
    sequencia += 1;
    const res = await request(app)
      .post('/livros')
      .send({
        titulo: `Livro ${sequencia}`,
        autor: 'Autor',
        isbn: String(9780000000000 + sequencia),
        quantidadeDisponivel,
      });
    expect(res.status).toBe(201);
    return res.body;
  };

  const criarUsuario = async (tipo = 'ALUNO') => {
    sequencia += 1;
    const res = await request(app)
      .post('/usuarios')
      .send({
        nome: `Usuário ${sequencia}`,
        matricula: `M${sequencia}`,
        email: `u${sequencia}@exemplo.com`,
        tipo,
      });
    expect(res.status).toBe(201);
    return res.body;
  };

  const estoque = async (livroId) =>
    (await prisma.livro.findUnique({ where: { id: livroId } })).quantidadeDisponivel;

  it('fluxo completo: emprestar, bloquear sem estoque, devolver e bloquear devolução duplicada', async () => {
    const livro = await criarLivro(1);
    const aluno = await criarUsuario('ALUNO');
    const professor = await criarUsuario('PROFESSOR');

    const emprestimo = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: aluno.id });
    expect(emprestimo.status).toBe(201);
    expect(emprestimo.body.status).toBe('ATIVO');
    const prazo =
      new Date(emprestimo.body.dataDevolucaoPrevista) - new Date(emprestimo.body.dataEmprestimo);
    expect(prazo).toBe(7 * DIA);
    expect(await estoque(livro.id)).toBe(0);

    const semEstoque = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: professor.id });
    expect(semEstoque.status).toBe(400);
    expect(semEstoque.body.erro).toMatch(/exemplares disponíveis/);

    const devolucao = await request(app).put(`/emprestimos/${emprestimo.body.id}/devolucao`);
    expect(devolucao.status).toBe(200);
    expect(devolucao.body.status).toBe('DEVOLVIDO');
    expect(devolucao.body.dataDevolucao).not.toBeNull();
    expect(await estoque(livro.id)).toBe(1);

    const duplicada = await request(app).put(`/emprestimos/${emprestimo.body.id}/devolucao`);
    expect(duplicada.status).toBe(400);
    expect(await estoque(livro.id)).toBe(1);

    const filtrados = await request(app).get(`/emprestimos?status=DEVOLVIDO&usuarioId=${aluno.id}`);
    expect(filtrados.body.map((e) => e.id)).toEqual([emprestimo.body.id]);
  });

  it('professor recebe prazo de 14 dias', async () => {
    const livro = await criarLivro(1);
    const professor = await criarUsuario('PROFESSOR');

    const res = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: professor.id });

    expect(new Date(res.body.dataDevolucaoPrevista) - new Date(res.body.dataEmprestimo)).toBe(
      14 * DIA,
    );
  });

  it('empréstimos concorrentes nunca deixam o estoque negativo', async () => {
    const livro = await criarLivro(2);
    const usuarios = await Promise.all(Array.from({ length: 5 }, () => criarUsuario()));

    const respostas = await Promise.all(
      usuarios.map((u) =>
        request(app).post('/emprestimos').send({ livroId: livro.id, usuarioId: u.id }),
      ),
    );

    expect(respostas.filter((r) => r.status === 201)).toHaveLength(2);
    expect(respostas.filter((r) => r.status === 400)).toHaveLength(3);
    expect(await estoque(livro.id)).toBe(0);
    expect(await prisma.emprestimo.count({ where: { livroId: livro.id } })).toBe(2);
  });

  it('empréstimos concorrentes do mesmo usuário respeitam o limite de 3', async () => {
    const livro = await criarLivro(10);
    const aluno = await criarUsuario();

    const respostas = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app).post('/emprestimos').send({ livroId: livro.id, usuarioId: aluno.id }),
      ),
    );

    expect(respostas.filter((r) => r.status === 201)).toHaveLength(3);
    expect(await prisma.emprestimo.count({ where: { usuarioId: aluno.id } })).toBe(3);
    expect(await estoque(livro.id)).toBe(7);
  });

  it('devoluções concorrentes do mesmo empréstimo devolvem o exemplar uma única vez', async () => {
    const livro = await criarLivro(1);
    const aluno = await criarUsuario();
    const { body: emprestimo } = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: aluno.id });

    const respostas = await Promise.all(
      Array.from({ length: 5 }, () => request(app).put(`/emprestimos/${emprestimo.id}/devolucao`)),
    );

    expect(respostas.filter((r) => r.status === 200)).toHaveLength(1);
    expect(respostas.filter((r) => r.status === 400)).toHaveLength(4);
    expect(await estoque(livro.id)).toBe(1);
  });

  it('falha ao gravar o empréstimo desfaz a redução do estoque (rollback)', async () => {
    const livro = await criarLivro(1);
    const aluno = await criarUsuario();
    const falha = new Error('falha simulada ao gravar o empréstimo');
    const criarRepositoriosComFalha = (db) => {
      const emprestimoRepository = new EmprestimoRepository(db);
      emprestimoRepository.criar = () => Promise.reject(falha);
      return {
        livroRepository: new LivroRepository(db),
        usuarioRepository: new UsuarioRepository(db),
        emprestimoRepository,
      };
    };
    const service = new EmprestimoService({
      ...criarRepositoriosComFalha(prisma),
      transactionManager: new PrismaTransactionManager(prisma, criarRepositoriosComFalha),
    });

    await expect(service.emprestar({ livroId: livro.id, usuarioId: aluno.id })).rejects.toBe(falha);
    expect(await estoque(livro.id)).toBe(1);
    expect(await prisma.emprestimo.count()).toBe(0);
  });

  it('atraso é identificado pela data prevista mesmo com status ATIVO no banco', async () => {
    const livro = await criarLivro(5);
    const aluno = await criarUsuario();
    const atrasado = await prisma.emprestimo.create({
      data: {
        livroId: livro.id,
        usuarioId: aluno.id,
        dataEmprestimo: new Date(Date.now() - 10 * DIA),
        dataDevolucaoPrevista: new Date(Date.now() - 3 * DIA),
        status: 'ATIVO',
      },
    });

    const lista = await request(app).get('/emprestimos?status=ATRASADO');
    expect(lista.body.map((e) => [e.id, e.status])).toEqual([[atrasado.id, 'ATRASADO']]);

    const bloqueado = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: aluno.id });
    expect(bloqueado.status).toBe(400);
    expect(bloqueado.body.erro).toMatch(/atraso/);
    expect(await estoque(livro.id)).toBe(5);
  });

  it('conflitos de unicidade e integridade viram 400 sem vazar detalhes do Prisma', async () => {
    const livro = await criarLivro(1);
    const aluno = await criarUsuario();
    await request(app).post('/emprestimos').send({ livroId: livro.id, usuarioId: aluno.id });

    const isbnDuplicado = await request(app).post('/livros').send({
      titulo: 'Outro',
      autor: 'Outro',
      isbn: livro.isbn,
      quantidadeDisponivel: 1,
    });
    const removerLivro = await request(app).delete(`/livros/${livro.id}`);
    const removerUsuario = await request(app).delete(`/usuarios/${aluno.id}`);

    for (const res of [isbnDuplicado, removerLivro, removerUsuario]) {
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toMatch(/prisma|P20\d\d|constraint/i);
    }
    expect(removerLivro.body.erro).toMatch(/empréstimos registrados/);
  });

  it('CRUD de livros e usuários persiste no banco', async () => {
    const livro = await criarLivro(1);
    const usuario = await criarUsuario();

    const livroAtualizado = await request(app)
      .put(`/livros/${livro.id}`)
      .send({ quantidadeDisponivel: 4 });
    const usuarioAtualizado = await request(app)
      .put(`/usuarios/${usuario.id}`)
      .send({ tipo: 'PROFESSOR' });
    expect(livroAtualizado.body).toMatchObject({ id: livro.id, quantidadeDisponivel: 4 });
    expect(usuarioAtualizado.body).toMatchObject({ id: usuario.id, tipo: 'PROFESSOR' });

    expect((await request(app).get('/livros')).body).toHaveLength(1);
    expect((await request(app).get(`/usuarios/${usuario.id}`)).status).toBe(200);
    expect((await request(app).delete(`/livros/${livro.id}`)).status).toBe(200);
    expect((await request(app).delete(`/usuarios/${usuario.id}`)).status).toBe(200);
    expect((await request(app).get(`/livros/${livro.id}`)).status).toBe(404);
  });
});
