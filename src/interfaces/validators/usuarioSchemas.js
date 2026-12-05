const { z } = require('zod');
const { TipoUsuario } = require('../../domain/entities/Usuario');

const usuarioCreateSchema = z.object({
  nome: z.string({ error: 'O nome é obrigatório' }).trim().min(1, 'O nome é obrigatório'),
  matricula: z
    .string({ error: 'A matrícula é obrigatória' })
    .trim()
    .min(1, 'A matrícula é obrigatória'),
  email: z.email({ error: 'E-mail inválido' }),
  tipo: z.enum([TipoUsuario.ALUNO, TipoUsuario.PROFESSOR], {
    error: 'O tipo deve ser ALUNO ou PROFESSOR',
  }),
});

const usuarioUpdateSchema = usuarioCreateSchema
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, 'Informe pelo menos um campo para atualizar');

module.exports = { usuarioCreateSchema, usuarioUpdateSchema };
