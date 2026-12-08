const { z } = require('zod');
const { ESTOQUE_MAXIMO } = require('../../domain/entities/Livro');

const livroCreateSchema = z.object({
  titulo: z.string({ error: 'O título é obrigatório' }).trim().min(1, 'O título é obrigatório'),
  autor: z.string({ error: 'O autor é obrigatório' }).trim().min(1, 'O autor é obrigatório'),
  isbn: z
    .string({ error: 'O ISBN é obrigatório' })
    .trim()
    .regex(/^(\d{10}|\d{13})$/, 'O ISBN deve ter 10 ou 13 dígitos numéricos'),
  categoria: z.string().trim().min(1).optional(),
  quantidadeDisponivel: z
    .number({ error: 'A quantidade disponível deve ser um número' })
    .int('A quantidade disponível deve ser um número inteiro')
    .min(0, 'A quantidade disponível não pode ser negativa')
    .max(ESTOQUE_MAXIMO, `A quantidade disponível não pode exceder ${ESTOQUE_MAXIMO}`),
});

const livroUpdateSchema = livroCreateSchema
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, 'Informe pelo menos um campo para atualizar');

module.exports = { livroCreateSchema, livroUpdateSchema };
