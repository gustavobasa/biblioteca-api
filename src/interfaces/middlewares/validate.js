const { ValidationError } = require('../../utils/errors');

/**
 * Middleware de validação com Zod.
 *
 * Uso: router.post('/livros', validate({ body: livroCreateSchema }), controller.criar)
 *
 * Valida body, params e query. Se algo estiver errado, gera um ValidationError (400)
 * com a lista de campos inválidos. Os dados validados ficam em req.validated.
 */
function validate(schemas) {
  return (req, _res, next) => {
    req.validated = req.validated || {};
    const detalhes = [];

    for (const origem of ['params', 'query', 'body']) {
      const schema = schemas[origem];
      if (!schema) continue;

      const resultado = schema.safeParse(req[origem] ?? {});
      if (resultado.success) {
        req.validated[origem] = resultado.data;
      } else {
        for (const issue of resultado.error.issues) {
          detalhes.push({
            campo: [origem, ...issue.path].join('.'),
            mensagem: issue.message,
          });
        }
      }
    }

    if (detalhes.length > 0) {
      return next(new ValidationError('Dados de entrada inválidos', detalhes));
    }
    return next();
  };
}

module.exports = validate;
