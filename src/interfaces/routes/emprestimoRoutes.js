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
        #swagger.description = 'Os filtros por usuário e status podem ser combinados. O status dos pendentes é calculado na consulta a partir do vencimento. Antes e no instante exato do vencimento o status é ATIVO. Depois do vencimento é ATRASADO. DEVOLVIDO é preservado.'
        #swagger.parameters['status'] = { in: 'query', description: 'Filtra pelo status', required: false, '@schema': { type: 'string', enum: ['ATIVO', 'DEVOLVIDO', 'ATRASADO'] } }
        #swagger.parameters['usuarioId'] = { in: 'query', description: 'Filtra pelo usuário', required: false, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Lista de empréstimos', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Emprestimo' } } } } }
        #swagger.responses[400] = { description: 'Filtro inválido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroValidacao' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return emprestimoController.listar(req, res);
  });

  router.get('/emprestimos/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Busca um empréstimo pelo id'
        #swagger.description = 'Retorna o status efetivo. Atraso começa após o instante previsto para devolução.'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do empréstimo', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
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
        #swagger.description = 'O limite é de 3 empréstimos simultâneos por usuário. Atraso ou falta de exemplar bloqueia novos empréstimos. Alunos têm prazo de 7 dias e professores têm prazo de 14 dias. O saldo disponível diminui em 1.'
        #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EmprestimoInput' } } } }
        #swagger.responses[201] = { description: 'Empréstimo realizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Emprestimo' } } } }
        #swagger.responses[400] = { description: 'Dados inválidos ou regra de negócio violada', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[404] = { description: 'Livro ou usuário não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return emprestimoController.emprestar(req, res);
  });

  router.put('/emprestimos/:id/devolucao', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Empréstimos']
        #swagger.summary = 'Registra a devolução de um empréstimo'
        #swagger.description = 'Registra a devolução, inclusive de empréstimo atrasado, e aumenta em 1 o saldo. Se o saldo atingir o limite antes do incremento, a devolução não é registrada.'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do empréstimo', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Devolução registrada', content: { 'application/json': { schema: { $ref: '#/components/schemas/EmprestimoDevolvido' } } } }
        #swagger.responses[400] = { description: 'Id inválido, empréstimo já devolvido ou estoque no limite máximo', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[404] = { description: 'Empréstimo ou livro vinculado não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return emprestimoController.devolver(req, res);
  });

  return router;
}

module.exports = emprestimoRoutes;
