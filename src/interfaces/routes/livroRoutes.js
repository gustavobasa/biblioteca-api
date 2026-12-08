const { Router } = require('express');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonSchemas');
const { livroCreateSchema, livroUpdateSchema } = require('../validators/livroSchemas');

/**
 * Rotas de Livros (CRUD completo).
 * Os comentários #swagger são lidos pelo swagger-autogen (npm run swagger).
 */
function livroRoutes(livroController) {
  const router = Router();

  router.get('/livros', (req, res) => {
    /*  #swagger.tags = ['Livros']
        #swagger.summary = 'Lista todos os livros'
        #swagger.description = 'Retorna todos os livros cadastrados na biblioteca.'
        #swagger.responses[200] = { description: 'Lista de livros', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Livro' } } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return livroController.listar(req, res);
  });

  router.get('/livros/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Livros']
        #swagger.summary = 'Busca um livro pelo id'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do livro', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Livro encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Livro' } } } }
        #swagger.responses[400] = { description: 'Id inválido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroValidacao' } } } }
        #swagger.responses[404] = { description: 'Livro não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return livroController.buscarPorId(req, res);
  });

  router.post('/livros', validate({ body: livroCreateSchema }), (req, res) => {
    /*  #swagger.tags = ['Livros']
        #swagger.summary = 'Cadastra um livro'
        #swagger.description = 'O ISBN deve ser único e ter 10 ou 13 dígitos.'
        #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LivroInput' } } } }
        #swagger.responses[201] = { description: 'Livro criado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Livro' } } } }
        #swagger.responses[400] = { description: 'Dados inválidos ou ISBN já cadastrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return livroController.criar(req, res);
  });

  router.put(
    '/livros/:id',
    validate({ params: idParamSchema, body: livroUpdateSchema }),
    (req, res) => {
      /*  #swagger.tags = ['Livros']
          #swagger.summary = 'Atualiza um livro'
          #swagger.description = 'Envie apenas os campos que deseja alterar. Se informado, quantidadeDisponivel define o saldo disponível absoluto.'
          #swagger.parameters['id'] = { in: 'path', description: 'Id do livro', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
          #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LivroUpdate' } } } }
          #swagger.responses[200] = { description: 'Livro atualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Livro' } } } }
          #swagger.responses[400] = { description: 'Dados inválidos ou ISBN já cadastrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
          #swagger.responses[404] = { description: 'Livro não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
          #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
          #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
      */
      return livroController.atualizar(req, res);
    },
  );

  router.delete('/livros/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Livros']
        #swagger.summary = 'Remove um livro'
        #swagger.description = 'A exclusão é bloqueada se houver qualquer empréstimo registrado, inclusive devolvido.'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do livro', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Livro removido', content: { 'application/json': { schema: { $ref: '#/components/schemas/Mensagem' }, example: { mensagem: 'Livro removido com sucesso' } } } }
        #swagger.responses[400] = { description: 'Id inválido ou livro com histórico de empréstimo, inclusive devolvido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[404] = { description: 'Livro não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return livroController.remover(req, res);
  });

  return router;
}

module.exports = livroRoutes;
