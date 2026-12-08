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
const { PrismaClient } = require('@prisma/client');

const RAIZ = path.join(__dirname, '..', '..');
// A CLI do Prisma é executada direto pelo Node. Assim funciona no Windows,
// onde node_modules/.bin/prisma é um script de shell que execFileSync não executa.
const PRISMA_CLI = require.resolve('prisma/build/index.js');

/**
 * URL do SQLite no formato aceito pelo Prisma em qualquer sistema:
 * "file:" + caminho absoluto com barras normais (ex.: file:C:/Temp/test.db).
 * O formato file:///C:/... do pathToFileURL não é aceito pelo Prisma no Windows.
 */
const urlSqlite = (caminho) => `file:${caminho.split(path.sep).join('/')}`;

const createApp = require('../../src/app');
const buildContainer = require('../../src/container');
const PrismaTransactionManager = require('../../src/infrastructure/database/PrismaTransactionManager');
const LivroRepository = require('../../src/infrastructure/repositories/LivroRepository');
const UsuarioRepository = require('../../src/infrastructure/repositories/UsuarioRepository');
const EmprestimoRepository = require('../../src/infrastructure/repositories/EmprestimoRepository');
const EmprestimoService = require('../../src/application/useCases/EmprestimoService');

jest.setTimeout(30000);

const DIA = 24 * 60 * 60 * 1000;

describe('Integração com SQLite', () => {
  let pastaTemporaria;
  let databaseUrl;
  let prisma;
  let app;
  let controllers;
  let sequencia = 0;

  beforeAll(() => {
    pastaTemporaria = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'biblioteca-api-test-')),
    );
    const caminhoBanco = path.resolve(pastaTemporaria, 'test.db');
    if (path.dirname(caminhoBanco) !== pastaTemporaria || fs.existsSync(caminhoBanco)) {
      throw new Error('O banco de integração deve ser criado dentro do diretório temporário');
    }
    databaseUrl = urlSqlite(caminhoBanco);

    // O ambiente da suíte não é alterado. A CLI e o cliente usam a mesma URL explícita.
    execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
      cwd: RAIZ,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });
    if (fs.realpathSync(caminhoBanco) !== caminhoBanco) {
      throw new Error('O banco de integração deve ser um arquivo no diretório temporário');
    }

    prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    controllers = buildContainer(prisma);
    app = createApp(controllers);
  });

  afterAll(async () => {
    try {
      await prisma?.$disconnect();
    } finally {
      if (pastaTemporaria) fs.rmSync(pastaTemporaria, { recursive: true, force: true });
    }
  });

  beforeEach(async () => {
    await prisma.emprestimo.deleteMany();
    await prisma.livro.deleteMany();
    await prisma.usuario.deleteMany();
  });

  afterEach(() => jest.restoreAllMocks());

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
    const recusas = respostas.filter((r) => r.status === 400);
    expect(recusas).toHaveLength(3);
    for (const recusa of recusas) expect(recusa.body.erro).toMatch(/limite de 3/);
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
      emprestimoRepository: new EmprestimoRepository(prisma),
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

  it.each([-1, 1.5, 2147483648])(
    'rejeita estoque %s sem gravar no POST ou no PUT',
    async (valor) => {
      const livro = await criarLivro(3);
      const isbn = '9781111111111';

      const criacao = await request(app)
        .post('/livros')
        .send({ titulo: 'Inválido', autor: 'Autor', isbn, quantidadeDisponivel: valor });
      expect(criacao.status).toBe(400);
      expect(await prisma.livro.count({ where: { isbn } })).toBe(0);

      const alteracao = await request(app)
        .put(`/livros/${livro.id}`)
        .send({ titulo: 'Inválido', quantidadeDisponivel: valor });
      expect(alteracao.status).toBe(400);
      expect(await prisma.livro.findUnique({ where: { id: livro.id } })).toMatchObject({
        titulo: livro.titulo,
        quantidadeDisponivel: 3,
      });
      await request(app).get('/livros').expect(200);
    },
  );

  it('aceita estoque máximo e reverte a devolução que ultrapassaria esse saldo', async () => {
    const maximo = 2147483647;
    const livro = await criarLivro(maximo);
    const usuario = await criarUsuario();
    expect(await estoque(livro.id)).toBe(maximo);
    const { body: emprestimo } = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: usuario.id })
      .expect(201);
    expect(await estoque(livro.id)).toBe(maximo - 1);
    await request(app)
      .put(`/livros/${livro.id}`)
      .send({ quantidadeDisponivel: maximo })
      .expect(200);

    const recusa = await request(app).put(`/emprestimos/${emprestimo.id}/devolucao`).expect(400);
    expect(recusa.body.erro).toMatch(/estoque.*limite máximo/);
    expect(await estoque(livro.id)).toBe(maximo);
    expect(await prisma.emprestimo.findUnique({ where: { id: emprestimo.id } })).toMatchObject({
      status: 'ATIVO',
      dataDevolucao: null,
    });

    await request(app)
      .put(`/livros/${livro.id}`)
      .send({ quantidadeDisponivel: maximo - 1 })
      .expect(200);
    await request(app).put(`/emprestimos/${emprestimo.id}/devolucao`).expect(200);
    expect(await estoque(livro.id)).toBe(maximo);
  });

  it('reverte uma devolução quando a escrita de estoque falha e retorna erro genérico', async () => {
    const livro = await criarLivro(1);
    const usuario = await criarUsuario();
    const { body: emprestimo } = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: usuario.id })
      .expect(201);
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    await prisma.$executeRaw`CREATE TRIGGER falha_devolucao
      BEFORE UPDATE OF quantidadeDisponivel ON Livro
      BEGIN SELECT RAISE(ABORT, 'falha de estoque de teste'); END`;
    try {
      const resposta = await request(app).put(`/emprestimos/${emprestimo.id}/devolucao`);
      expect(await estoque(livro.id)).toBe(0);
      expect(await prisma.emprestimo.findUnique({ where: { id: emprestimo.id } })).toMatchObject({
        status: 'ATIVO',
        dataDevolucao: null,
      });
      expect(resposta.status).toBe(500);
      expect(resposta.body).toEqual({ erro: 'Erro interno do servidor' });
      expect(log).toHaveBeenCalled();
    } finally {
      await prisma.$executeRaw`DROP TRIGGER falha_devolucao`;
    }
  });

  it('reverte uma inserção rejeitada pelo SQLite sem classificar a falha como vínculo ausente', async () => {
    const livro = await criarLivro(1);
    const usuario = await criarUsuario();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await prisma.$executeRaw`CREATE TRIGGER falha_emprestimo
      BEFORE INSERT ON Emprestimo
      BEGIN SELECT RAISE(ABORT, 'falha de inserção de teste'); END`;
    try {
      const resposta = await request(app).post('/emprestimos').send({
        livroId: livro.id,
        usuarioId: usuario.id,
      });
      expect(await estoque(livro.id)).toBe(1);
      expect(await prisma.emprestimo.count()).toBe(0);
      expect(resposta.status).toBe(500);
      expect(resposta.body).toEqual({ erro: 'Erro interno do servidor' });
    } finally {
      await prisma.$executeRaw`DROP TRIGGER falha_emprestimo`;
    }
  });

  it('retorna 503 sem gravar empréstimo com o SQLite ocupado por outro escritor', async () => {
    const livro = await criarLivro(1);
    const usuario = await criarUsuario();
    const escritor = new PrismaClient({ datasourceUrl: databaseUrl });
    let sinalizarEscrita;
    let liberarEscrita;
    const gravou = new Promise((resolve) => {
      sinalizarEscrita = resolve;
    });
    const aguardarLiberacao = new Promise((resolve) => {
      liberarEscrita = resolve;
    });
    const escrita = escritor.$transaction(
      async (tx) => {
        await tx.livro.update({
          where: { id: livro.id },
          data: { titulo: 'Escritor independente' },
        });
        sinalizarEscrita();
        await aguardarLiberacao;
      },
      { timeout: 12000 },
    );
    jest.spyOn(console, 'error').mockImplementation(() => {});

    let resposta;
    try {
      await Promise.race([gravou, escrita]);
      resposta = await request(app).post('/emprestimos').send({
        livroId: livro.id,
        usuarioId: usuario.id,
      });
    } finally {
      liberarEscrita();
      try {
        await escrita;
      } finally {
        await escritor.$disconnect();
      }
    }

    expect(await estoque(livro.id)).toBe(1);
    expect(await prisma.emprestimo.count()).toBe(0);
    expect(resposta.status).toBe(503);
    expect(resposta.body).toEqual({ erro: expect.stringMatching(/temporariamente indisponível/) });
    await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: usuario.id })
      .expect(201);
  });

  it.each(['empréstimo', 'devolução'])(
    'PUT parcial preserva o estoque após %s intercalado',
    async (operacao) => {
      const livro = await criarLivro(2);
      const usuario = await criarUsuario();
      const emprestar = () =>
        request(app)
          .post('/emprestimos')
          .send({
            livroId: livro.id,
            usuarioId: usuario.id,
          })
          .expect(201);
      const anterior = operacao === 'devolução' ? (await emprestar()).body : undefined;

      const service = controllers.livroController.livroService;
      const buscar = service.buscarPorId.bind(service);
      let sinalizarLeitura;
      let liberarLeitura;
      const leu = new Promise((resolve) => {
        sinalizarLeitura = resolve;
      });
      const aguardarLiberacao = new Promise((resolve) => {
        liberarLeitura = resolve;
      });
      jest.spyOn(service, 'buscarPorId').mockImplementationOnce(async (id) => {
        const resultado = await buscar(id);
        sinalizarLeitura();
        await aguardarLiberacao;
        return resultado;
      });
      const atualizacao = request(app)
        .put(`/livros/${livro.id}`)
        .send({ titulo: 'Novo título' })
        .then((res) => res);
      try {
        await Promise.race([leu, atualizacao]);
        if (anterior) await request(app).put(`/emprestimos/${anterior.id}/devolucao`).expect(200);
        else await emprestar();
      } finally {
        liberarLeitura();
        const resposta = await atualizacao;
        expect(resposta.status).toBe(200);
        expect(resposta.body.titulo).toBe('Novo título');
      }
      expect(await estoque(livro.id)).toBe(anterior ? 2 : 1);
    },
  );

  it.each(['ATIVO', 'ATRASADO'])(
    'calcula o status pelo prazo mesmo quando persistido como %s',
    async (status) => {
      const livro = await criarLivro(5);
      const usuario = await criarUsuario();
      const outroUsuario = await criarUsuario();
      const prazo = new Date('2027-01-08T12:00:00Z');
      const emprestimo = await prisma.emprestimo.create({
        data: {
          livroId: livro.id,
          usuarioId: usuario.id,
          status,
          dataDevolucaoPrevista: prazo,
          dataEmprestimo: new Date(prazo.getTime() - 7 * DIA),
        },
      });
      const relogio = jest.spyOn(controllers.emprestimoController.emprestimoService, 'relogio');
      const ids = async (query) => {
        const { body } = await request(app).get(`/emprestimos${query}`).expect(200);
        return body.map((item) => item.id);
      };

      for (const diferenca of [-1, 0, 1]) {
        relogio.mockReturnValue(new Date(prazo.getTime() + diferenca));
        const efetivo = diferenca > 0 ? 'ATRASADO' : 'ATIVO';
        const { body: lista } = await request(app).get('/emprestimos').expect(200);
        const { body: detalhe } = await request(app)
          .get(`/emprestimos/${emprestimo.id}`)
          .expect(200);
        expect(lista).toEqual([detalhe]);
        expect(detalhe.status).toBe(efetivo);
        expect(await ids('?status=ATIVO')).toEqual(diferenca > 0 ? [] : [emprestimo.id]);
        expect(await ids('?status=ATRASADO')).toEqual(diferenca > 0 ? [emprestimo.id] : []);
        expect(await ids(`?status=${efetivo}&usuarioId=${usuario.id}`)).toEqual([emprestimo.id]);
        expect(await ids(`?status=${efetivo}&usuarioId=${outroUsuario.id}`)).toEqual([]);
        expect(await ids('?status=DEVOLVIDO')).toEqual([]);
      }

      const bloqueio = await request(app)
        .post('/emprestimos')
        .send({
          livroId: livro.id,
          usuarioId: usuario.id,
        })
        .expect(400);
      expect(bloqueio.body.erro).toMatch(/atraso/);
      expect(await prisma.emprestimo.findUnique({ where: { id: emprestimo.id } })).toMatchObject({
        status,
      });
      relogio.mockReturnValue(prazo);
      await request(app)
        .post('/emprestimos')
        .send({ livroId: livro.id, usuarioId: usuario.id })
        .expect(201);
    },
  );

  it('preserva a proteção contra exclusão depois da devolução do último empréstimo', async () => {
    const livro = await criarLivro(1);
    const usuario = await criarUsuario();
    const { body: emprestimo } = await request(app)
      .post('/emprestimos')
      .send({ livroId: livro.id, usuarioId: usuario.id })
      .expect(201);
    await request(app).put(`/emprestimos/${emprestimo.id}/devolucao`).expect(200);

    for (const recurso of [`/livros/${livro.id}`, `/usuarios/${usuario.id}`]) {
      const resposta = await request(app).delete(recurso).expect(400);
      expect(resposta.body.erro).toMatch(/empréstimos registrados/);
      await request(app).get(recurso).expect(200);
    }
    expect(await prisma.emprestimo.count()).toBe(1);
  });
});
