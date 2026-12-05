/**
 * Gera o swagger.json a partir dos comentários #swagger das rotas.
 * Rodar: npm run swagger
 * A documentação fica disponível em http://localhost:3000/api-docs
 */
const swaggerAutogen = require('swagger-autogen')({ openapi: '3.0.0', language: 'pt-BR' });

const erro = (exemplo) => ({
  type: 'object',
  properties: { erro: { type: 'string', example: exemplo } },
});

const doc = {
  info: {
    title: 'Biblioteca API',
    version: '1.0.0',
    description:
      'API RESTful para gerenciar o empréstimo de livros de uma biblioteca escolar. ' +
      'Trabalho Final de Análise e Projeto de Sistemas II.',
  },
  servers: [{ url: 'http://localhost:3000', description: 'Servidor local' }],
  tags: [
    { name: 'Livros', description: 'CRUD de livros' },
    { name: 'Usuários', description: 'CRUD de usuários (alunos e professores)' },
    { name: 'Empréstimos', description: 'Empréstimo e devolução de livros' },
  ],
  components: {
    '@schemas': {
      Livro: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          titulo: { type: 'string', example: 'Dom Casmurro' },
          autor: { type: 'string', example: 'Machado de Assis' },
          isbn: { type: 'string', example: '9788535910663' },
          categoria: { type: 'string', example: 'Romance' },
          quantidadeDisponivel: { type: 'integer', example: 3 },
        },
      },
      LivroInput: {
        type: 'object',
        required: ['titulo', 'autor', 'isbn', 'quantidadeDisponivel'],
        properties: {
          titulo: { type: 'string', example: 'Dom Casmurro' },
          autor: { type: 'string', example: 'Machado de Assis' },
          isbn: { type: 'string', description: '10 ou 13 dígitos', example: '9788535910663' },
          categoria: { type: 'string', example: 'Romance' },
          quantidadeDisponivel: { type: 'integer', minimum: 0, example: 3 },
        },
      },
      LivroUpdate: {
        type: 'object',
        description: 'Todos os campos são opcionais, mas pelo menos um deve ser enviado',
        properties: {
          titulo: { type: 'string', example: 'Dom Casmurro (edição comentada)' },
          quantidadeDisponivel: { type: 'integer', minimum: 0, example: 5 },
        },
      },
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nome: { type: 'string', example: 'Ana Souza' },
          matricula: { type: 'string', example: '2024001' },
          email: { type: 'string', example: 'ana.souza@exemplo.com' },
          tipo: { type: 'string', enum: ['ALUNO', 'PROFESSOR'], example: 'ALUNO' },
        },
      },
      UsuarioInput: {
        type: 'object',
        required: ['nome', 'matricula', 'email', 'tipo'],
        properties: {
          nome: { type: 'string', example: 'Ana Souza' },
          matricula: { type: 'string', example: '2024001' },
          email: { type: 'string', format: 'email', example: 'ana.souza@exemplo.com' },
          tipo: { type: 'string', enum: ['ALUNO', 'PROFESSOR'], example: 'ALUNO' },
        },
      },
      UsuarioUpdate: {
        type: 'object',
        description: 'Todos os campos são opcionais, mas pelo menos um deve ser enviado',
        properties: {
          email: { type: 'string', format: 'email', example: 'ana.nova@exemplo.com' },
          tipo: { type: 'string', enum: ['ALUNO', 'PROFESSOR'], example: 'PROFESSOR' },
        },
      },
      Emprestimo: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          livroId: { type: 'integer', example: 1 },
          usuarioId: { type: 'integer', example: 1 },
          dataEmprestimo: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-05T10:00:00.000Z',
          },
          dataDevolucaoPrevista: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-12T10:00:00.000Z',
          },
          dataDevolucao: { type: 'string', format: 'date-time', nullable: true, example: null },
          status: { type: 'string', enum: ['ATIVO', 'DEVOLVIDO', 'ATRASADO'], example: 'ATIVO' },
        },
      },
      EmprestimoDevolvido: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          livroId: { type: 'integer', example: 1 },
          usuarioId: { type: 'integer', example: 1 },
          dataEmprestimo: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-05T10:00:00.000Z',
          },
          dataDevolucaoPrevista: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-12T10:00:00.000Z',
          },
          dataDevolucao: {
            type: 'string',
            format: 'date-time',
            example: '2026-12-10T15:30:00.000Z',
          },
          status: { type: 'string', example: 'DEVOLVIDO' },
        },
      },
      EmprestimoInput: {
        type: 'object',
        required: ['livroId', 'usuarioId'],
        properties: {
          livroId: { type: 'integer', example: 1 },
          usuarioId: { type: 'integer', example: 1 },
        },
      },
      Mensagem: {
        type: 'object',
        properties: { mensagem: { type: 'string', example: 'Removido com sucesso' } },
      },
      ErroValidacao: {
        type: 'object',
        properties: {
          erro: { type: 'string', example: 'Dados de entrada inválidos' },
          detalhes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                campo: { type: 'string', example: 'body.isbn' },
                mensagem: { type: 'string', example: 'O ISBN deve ter 10 ou 13 dígitos numéricos' },
              },
            },
          },
        },
      },
      ErroRegraNegocio: erro('O usuário já possui 3 empréstimos ativos'),
      ErroNaoEncontrado: erro('Recurso não encontrado'),
      ErroInterno: erro('Erro interno do servidor'),
    },
  },
};

const outputFile = './swagger.json';
const endpointsFiles = [
  './src/interfaces/routes/livroRoutes.js',
  './src/interfaces/routes/usuarioRoutes.js',
  './src/interfaces/routes/emprestimoRoutes.js',
];

swaggerAutogen(outputFile, endpointsFiles, doc);
