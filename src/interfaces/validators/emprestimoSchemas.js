const { z } = require('zod');
const { StatusEmprestimo } = require('../../domain/entities/Emprestimo');

const idObrigatorio = (campo) =>
  z
    .number({ error: `${campo} deve ser um número` })
    .int(`${campo} deve ser um número inteiro`)
    .positive(`${campo} deve ser maior que zero`);

const emprestimoCreateSchema = z.object({
  livroId: idObrigatorio('livroId'),
  usuarioId: idObrigatorio('usuarioId'),
});

const emprestimoQuerySchema = z.object({
  status: z
    .enum(Object.values(StatusEmprestimo), {
      error: 'O status deve ser ATIVO, DEVOLVIDO ou ATRASADO',
    })
    .optional(),
  usuarioId: z.coerce.number().int().positive('usuarioId deve ser maior que zero').optional(),
});

module.exports = { emprestimoCreateSchema, emprestimoQuerySchema };
