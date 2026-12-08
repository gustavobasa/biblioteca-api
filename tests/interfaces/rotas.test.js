/**
 * Testes da camada HTTP (rotas + controllers + validação + tratamento de erros).
 *
 * Os services são MOCKS (jest.fn): assim testamos só a camada de interface,
 * isolada do banco e das regras de negócio.
 */
const request = require('supertest');
const createApp = require('../../src/app');
const LivroController = require('../../src/interfaces/controllers/LivroController');
const UsuarioController = require('../../src/interfaces/controllers/UsuarioController');
const EmprestimoController = require('../../src/interfaces/controllers/EmprestimoController');
const { NotFoundError, BusinessRuleError } = require('../../src/utils/errors');

const crudServiceMock = () => ({
  criar: jest.fn(),
  listar: jest.fn(),
  buscarPorId: jest.fn(),
  atualizar: jest.fn(),
  remover: jest.fn(),
});

describe('Rotas da API', () => {
  let livroService;
  let usuarioService;
  let emprestimoService;
  let app;

  beforeEach(() => {
    livroService = crudServiceMock();
    usuarioService = crudServiceMock();
    emprestimoService = {
      emprestar: jest.fn(),
      devolver: jest.fn(),
      listar: jest.fn(),
      buscarPorId: jest.fn(),
    };
    jest.spyOn(console, 'error').mockImplementation(() => {});

    app = createApp({
      livroController: new LivroController(livroService),
      usuarioController: new UsuarioController(usuarioService),
      emprestimoController: new EmprestimoController(emprestimoService),
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const livroValido = {
    titulo: 'Dom Casmurro',
    autor: 'Machado de Assis',
    isbn: '9788535910663',
    quantidadeDisponivel: 3,
  };

  describe('Livros', () => {
    it('GET /livros -> 200 com a lista', async () => {
      livroService.listar.mockResolvedValue([{ id: 1, ...livroValido }]);
      const res = await request(app).get('/livros');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });

    it('POST /livros -> 201 e repassa os dados validados ao service', async () => {
      livroService.criar.mockResolvedValue({ id: 1, ...livroValido });
      const res = await request(app).post('/livros').send(livroValido);
      expect(res.status).toBe(201);
      expect(livroService.criar).toHaveBeenCalledWith(livroValido);
    });

    it('POST /livros com dados inválidos -> 400 e não chama o service', async () => {
      const res = await request(app)
        .post('/livros')
        .send({ titulo: '', isbn: '123', quantidadeDisponivel: -1 });
      expect(res.status).toBe(400);
      expect(res.body.erro).toBe('Dados de entrada inválidos');
      expect(res.body.detalhes.map((d) => d.campo)).toEqual(
        expect.arrayContaining([
          'body.titulo',
          'body.autor',
          'body.isbn',
          'body.quantidadeDisponivel',
        ]),
      );
      expect(livroService.criar).not.toHaveBeenCalled();
    });

    it('GET /livros/:id com id não numérico -> 400', async () => {
      const res = await request(app).get('/livros/abc');
      expect(res.status).toBe(400);
    });

    it('GET /livros/:id inexistente -> 404', async () => {
      livroService.buscarPorId.mockRejectedValue(new NotFoundError('Livro não encontrado'));
      const res = await request(app).get('/livros/99');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ erro: 'Livro não encontrado' });
      expect(livroService.buscarPorId).toHaveBeenCalledWith(99);
    });

    it('PUT /livros/:id -> 200 com atualização parcial', async () => {
      livroService.atualizar.mockResolvedValue({ id: 1, ...livroValido, quantidadeDisponivel: 5 });
      const res = await request(app).put('/livros/1').send({ quantidadeDisponivel: 5 });
      expect(res.status).toBe(200);
      expect(livroService.atualizar).toHaveBeenCalledWith(1, { quantidadeDisponivel: 5 });
    });

    it('PUT /livros/:id sem campos -> 400', async () => {
      const res = await request(app).put('/livros/1').send({});
      expect(res.status).toBe(400);
    });

    it('DELETE /livros/:id -> 200 com mensagem', async () => {
      livroService.remover.mockResolvedValue();
      const res = await request(app).delete('/livros/1');
      expect(res.status).toBe(200);
      expect(res.body.mensagem).toBe('Livro removido com sucesso');
    });
  });

  describe('Usuários', () => {
    const usuarioValido = {
      nome: 'Ana Souza',
      matricula: '2024001',
      email: 'ana@exemplo.com',
      tipo: 'ALUNO',
    };

    it('POST /usuarios -> 201', async () => {
      usuarioService.criar.mockResolvedValue({ id: 1, ...usuarioValido });
      const res = await request(app).post('/usuarios').send(usuarioValido);
      expect(res.status).toBe(201);
    });

    it('POST /usuarios com e-mail e tipo inválidos -> 400', async () => {
      const res = await request(app)
        .post('/usuarios')
        .send({ ...usuarioValido, email: 'nao-e-email', tipo: 'VISITANTE' });
      expect(res.status).toBe(400);
      expect(res.body.detalhes.map((d) => d.campo)).toEqual(['body.email', 'body.tipo']);
    });

    it('GET, PUT e DELETE /usuarios/:id -> 200', async () => {
      usuarioService.listar.mockResolvedValue([]);
      usuarioService.buscarPorId.mockResolvedValue({ id: 1, ...usuarioValido });
      usuarioService.atualizar.mockResolvedValue({ id: 1, ...usuarioValido, tipo: 'PROFESSOR' });
      usuarioService.remover.mockResolvedValue();

      expect((await request(app).get('/usuarios')).status).toBe(200);
      expect((await request(app).get('/usuarios/1')).status).toBe(200);
      expect((await request(app).put('/usuarios/1').send({ tipo: 'PROFESSOR' })).status).toBe(200);
      expect((await request(app).delete('/usuarios/1')).status).toBe(200);
    });
  });

  describe('Empréstimos', () => {
    it('POST /emprestimos -> 201', async () => {
      emprestimoService.emprestar.mockResolvedValue({
        id: 1,
        livroId: 1,
        usuarioId: 1,
        status: 'ATIVO',
      });
      const res = await request(app).post('/emprestimos').send({ livroId: 1, usuarioId: 1 });
      expect(res.status).toBe(201);
      expect(emprestimoService.emprestar).toHaveBeenCalledWith({ livroId: 1, usuarioId: 1 });
    });

    it('POST /emprestimos com regra de negócio violada -> 400', async () => {
      emprestimoService.emprestar.mockRejectedValue(
        new BusinessRuleError('O usuário já possui 3 empréstimos ativos'),
      );
      const res = await request(app).post('/emprestimos').send({ livroId: 1, usuarioId: 1 });
      expect(res.status).toBe(400);
      expect(res.body.erro).toBe('O usuário já possui 3 empréstimos ativos');
    });

    it('POST /emprestimos sem livroId -> 400', async () => {
      const res = await request(app).post('/emprestimos').send({ usuarioId: 1 });
      expect(res.status).toBe(400);
    });

    it('GET /emprestimos repassa os filtros da query convertidos', async () => {
      emprestimoService.listar.mockResolvedValue([]);
      const res = await request(app).get('/emprestimos?status=ATIVO&usuarioId=2');
      expect(res.status).toBe(200);
      expect(emprestimoService.listar).toHaveBeenCalledWith({ status: 'ATIVO', usuarioId: 2 });
    });

    it('GET /emprestimos com status inválido -> 400', async () => {
      const res = await request(app).get('/emprestimos?status=PERDIDO');
      expect(res.status).toBe(400);
    });

    it('GET /emprestimos/:id e PUT /emprestimos/:id/devolucao -> 200', async () => {
      emprestimoService.buscarPorId.mockResolvedValue({ id: 1 });
      emprestimoService.devolver.mockResolvedValue({ id: 1, status: 'DEVOLVIDO' });
      expect((await request(app).get('/emprestimos/1')).status).toBe(200);
      const res = await request(app).put('/emprestimos/1/devolucao');
      expect(res.status).toBe(200);
      expect(emprestimoService.devolver).toHaveBeenCalledWith(1);
    });
  });

  describe('Tratamento de erros', () => {
    it('erro inesperado no service -> 500 sem vazar detalhes', async () => {
      livroService.listar.mockRejectedValue(new Error('conexão caiu'));
      const res = await request(app).get('/livros');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ erro: 'Erro interno do servidor' });
    });

    it('JSON mal formatado -> 400', async () => {
      const res = await request(app)
        .post('/livros')
        .set('Content-Type', 'application/json')
        .send('{ titulo: ');
      expect(res.status).toBe(400);
    });

    it('rota inexistente -> 404', async () => {
      const res = await request(app).get('/nao-existe');
      expect(res.status).toBe(404);
    });

    it('Swagger disponível em /api-docs', async () => {
      const res = await request(app).get('/api-docs/');
      expect(res.status).toBe(200);
      expect(res.text).toContain('swagger-ui');
    });
  });
});

describe('Contrato OpenAPI gerado', () => {
  const swagger = require('../../swagger.json');

  it('declara parâmetros escalares de caminho e permite combinar os filtros de empréstimo', () => {
    for (const [caminho, operacoes] of Object.entries(swagger.paths)) {
      if (!caminho.includes('{id}')) continue;
      for (const operacao of Object.values(operacoes)) {
        expect(operacao.parameters).toContainEqual({
          name: 'id',
          in: 'path',
          required: true,
          description: expect.any(String),
          schema: { type: 'integer', minimum: 1, example: 1 },
        });
      }
    }
    expect(swagger.paths['/emprestimos'].get.parameters).toEqual([
      expect.objectContaining({
        name: 'status',
        in: 'query',
        schema: { type: 'string', enum: ['ATIVO', 'DEVOLVIDO', 'ATRASADO'] },
      }),
      expect.objectContaining({
        name: 'usuarioId',
        in: 'query',
        schema: { type: 'integer', minimum: 1, example: 1 },
      }),
    ]);
  });

  it('documenta a faixa do estoque, categoria nula na resposta e campos das atualizações parciais', () => {
    const { Livro, LivroInput, LivroUpdate, UsuarioUpdate } = swagger.components.schemas;
    for (const schema of [Livro, LivroInput, LivroUpdate]) {
      expect(schema.properties.quantidadeDisponivel).toMatchObject({
        type: 'integer',
        minimum: 0,
        maximum: 2147483647,
      });
    }
    expect(Livro.properties.categoria).toMatchObject({ type: 'string', nullable: true });
    expect(LivroInput.properties.categoria).not.toHaveProperty('nullable');
    expect(Object.keys(LivroUpdate.properties)).toEqual([
      'titulo',
      'autor',
      'isbn',
      'categoria',
      'quantidadeDisponivel',
    ]);
    expect(Object.keys(UsuarioUpdate.properties)).toEqual(['nome', 'matricula', 'email', 'tipo']);
  });

  it('publica schemas de validação, regra de negócio e indisponibilidade nas escritas', () => {
    const operacoes = Object.values(swagger.paths).flatMap((item) =>
      Object.entries(item)
        .filter(([metodo]) => metodo !== 'get')
        .map(([, operacao]) => operacao),
    );
    expect(operacoes).toHaveLength(8);
    for (const { responses } of operacoes) {
      expect(responses['400'].content['application/json'].schema.$ref).toBe(
        '#/components/schemas/ErroEntradaOuRegraNegocio',
      );
      expect(responses['503'].content['application/json'].schema.$ref).toBe(
        '#/components/schemas/ErroIndisponibilidade',
      );
    }
    expect(swagger.components.schemas.ErroEntradaOuRegraNegocio.anyOf).toEqual([
      { $ref: '#/components/schemas/ErroValidacao' },
      { $ref: '#/components/schemas/ErroRegraNegocio' },
    ]);
  });
});
