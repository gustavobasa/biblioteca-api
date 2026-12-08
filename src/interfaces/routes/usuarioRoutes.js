const { Router } = require('express');
const validate = require('../middlewares/validate');
const { idParamSchema } = require('../validators/commonSchemas');
const { usuarioCreateSchema, usuarioUpdateSchema } = require('../validators/usuarioSchemas');

/**
 * Rotas de Usuários (CRUD completo).
 */
function usuarioRoutes(usuarioController) {
  const router = Router();

  router.get('/usuarios', (req, res) => {
    /*  #swagger.tags = ['Usuários']
        #swagger.summary = 'Lista todos os usuários'
        #swagger.responses[200] = { description: 'Lista de usuários', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Usuario' } } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return usuarioController.listar(req, res);
  });

  router.get('/usuarios/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Usuários']
        #swagger.summary = 'Busca um usuário pelo id'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do usuário', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Usuário encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } } }
        #swagger.responses[400] = { description: 'Id inválido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroValidacao' } } } }
        #swagger.responses[404] = { description: 'Usuário não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
    */
    return usuarioController.buscarPorId(req, res);
  });

  router.post('/usuarios', validate({ body: usuarioCreateSchema }), (req, res) => {
    /*  #swagger.tags = ['Usuários']
        #swagger.summary = 'Cadastra um usuário'
        #swagger.description = 'O tipo define o prazo de devolução: ALUNO = 7 dias, PROFESSOR = 14 dias. Matrícula e e-mail devem ser únicos.'
        #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioInput' } } } }
        #swagger.responses[201] = { description: 'Usuário criado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } } }
        #swagger.responses[400] = { description: 'Dados inválidos ou matrícula/e-mail já cadastrados', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return usuarioController.criar(req, res);
  });

  router.put(
    '/usuarios/:id',
    validate({ params: idParamSchema, body: usuarioUpdateSchema }),
    (req, res) => {
      /*  #swagger.tags = ['Usuários']
          #swagger.summary = 'Atualiza um usuário'
          #swagger.description = 'Envie apenas os campos que deseja alterar.'
          #swagger.parameters['id'] = { in: 'path', description: 'Id do usuário', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
          #swagger.requestBody = { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UsuarioUpdate' } } } }
          #swagger.responses[200] = { description: 'Usuário atualizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/Usuario' } } } }
          #swagger.responses[400] = { description: 'Dados inválidos ou matrícula/e-mail já cadastrados', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
          #swagger.responses[404] = { description: 'Usuário não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
          #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
          #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
      */
      return usuarioController.atualizar(req, res);
    },
  );

  router.delete('/usuarios/:id', validate({ params: idParamSchema }), (req, res) => {
    /*  #swagger.tags = ['Usuários']
        #swagger.summary = 'Remove um usuário'
        #swagger.description = 'A exclusão é bloqueada se houver qualquer empréstimo registrado, inclusive devolvido.'
        #swagger.parameters['id'] = { in: 'path', description: 'Id do usuário', required: true, '@schema': { type: 'integer', minimum: 1, example: 1 } }
        #swagger.responses[200] = { description: 'Usuário removido', content: { 'application/json': { schema: { $ref: '#/components/schemas/Mensagem' }, example: { mensagem: 'Usuário removido com sucesso' } } } }
        #swagger.responses[400] = { description: 'Id inválido ou usuário com histórico de empréstimo, inclusive devolvido', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroEntradaOuRegraNegocio' } } } }
        #swagger.responses[404] = { description: 'Usuário não encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroNaoEncontrado' } } } }
        #swagger.responses[500] = { description: 'Erro interno do servidor', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroInterno' } } } }
        #swagger.responses[503] = { description: 'Banco de dados temporariamente indisponível', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErroIndisponibilidade' } } } }
    */
    return usuarioController.remover(req, res);
  });

  return router;
}

module.exports = usuarioRoutes;
