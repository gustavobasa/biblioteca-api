const { z } = require('zod');

/** Valida o :id da URL (ex.: /livros/abc -> 400). */
const idParamSchema = z.object({
  id: z.coerce
    .number({ error: 'O id deve ser um número' })
    .int('O id deve ser um número inteiro')
    .positive('O id deve ser maior que zero'),
});

module.exports = { idParamSchema };
