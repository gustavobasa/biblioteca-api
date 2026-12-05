const { AppError } = require('../../utils/errors');

/**
 * Middleware central de tratamento de erros.
 *
 * Todo erro lançado em controllers, services ou entidades chega aqui
 * (o Express 5 já repassa os erros de funções async automaticamente).
 * Assim nenhum controller precisa de try/catch.
 *
 * Formato da resposta: { "erro": "mensagem", "detalhes": [...] }
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const corpo = { erro: err.message };
    if (err.details) corpo.detalhes = err.details;
    return res.status(err.statusCode).json(corpo);
  }

  // JSON mal formatado no corpo da requisição
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'O corpo da requisição não é um JSON válido' });
  }

  console.error(err);
  return res.status(500).json({ erro: 'Erro interno do servidor' });
}

/** Rota inexistente -> 404 */
function notFoundHandler(req, res) {
  res.status(404).json({ erro: `Rota ${req.method} ${req.originalUrl} não encontrada` });
}

module.exports = { errorHandler, notFoundHandler };
