const { Router } = require('express');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonSchemas');
const {
  emprestimoCreateSchema,
  emprestimoQuerySchema,
} = require('../validators/emprestimoSchemas');

/**
 * Rotas de Empréstimos: emprestar, devolver, listar e buscar.
 */
function emprestimoRoutes(emprestimoController) {
  const router = Router();

  router.get('/emprestimos', validate({ query: emprestimoQuerySchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Lista os empréstimos'
        #swagger.description = 'Pode filtrar por status e/ou por usuário.'
        #swagger.parameters['status'] = { in: 'query', description: 'Filtra pelo status', required: false, schema: { type: 'string', enum: ['ATIVO', 'DEVOLVIDO', 'ATRASADO'] } }
        #swagger.parameters['usuarioId'] = { in: 'query', description: 'Filtra pelo usuário', required: false, schema: { type: 'integer', example: 1 } }
        #swagger.responses[200] = { description: 'Lista de empréstimos', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Emprestimo' } } } } }
        #swagger.responses[400] = { description: 'Filtro inválido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroValidacao' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return emprestimoController.listar(req, res);
  });

  router.get('/emprestimos/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Busca um empréstimo pelo id'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do empréstimo', required: true, schema: { type: 'integer', example: 1 } }
        #swagger.responses[200] = { description: 'Empréstimo encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Emprestimo' } } } }
        #swagger.responses[400] = { description: 'Id inválido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroValidacao' } } } }
        #swagger.responses[404] = { description: 'Empréstimo não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return emprestimoController.buscarPorId(req, res);
  });

  router.post('/emprestimos', validate({ body: emprestimoCreateSchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Realiza um empréstimo'
        #swagger.description = 'Regras: o usuário pode ter no máximo 3 empréstimos ativos; usuário com devolução atrasada não pode pegar livro; o livro precisa ter exemplar disponível. Prazo: ALUNO = 7 dias, PROFESSOR = 14 dias. Ao emprestar, a quantidade disponível do livro diminui em 1.'
        #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EmprestimoInput' } } } }
        #swagger.responses[201] = { description: 'Empréstimo realizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Emprestimo' } } } }
        #swagger.responses[400] = { description: 'Dados inválidos ou regra de negócio violada', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroRegraNegocio' } } } }
        #swagger.responses[404] = { description: 'Livro ou usuário não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return emprestimoController.emprestar(req, res);
  });

  router.put('/emprestimos/:id/devolucao', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Registra a devolução de um empréstimo'
        #swagger.description = 'Muda o status para DEVOLVIDO e aumenta em 1 a quantidade disponível do livro.'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do empréstimo', required: true, schema: { type: 'integer', example: 1 } }
        #swagger.responses[200] = { description: 'Devolução registrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/EmprestimoDevolvido' } } } }
        #swagger.responses[400] = { description: 'Empréstimo já devolvido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroRegraNegocio' }, example: { erro: 'Este empréstimo já foi devolvido' } } } }
        #swagger.responses[404] = { description: 'Empréstimo não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return emprestimoController.devolver(req, res);
  });

  return router;
}

module.exports = emprestimoRoutes;
