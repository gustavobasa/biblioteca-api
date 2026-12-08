/**
 * Repository de Usuários (persistência com Prisma).
 * Recebe o cliente do banco pelo construtor e devolve entidades de domínio.
 */
const { Usuario } = require('../../domain/entities/Usuario');
const { comTraducaoDeErros, apenasDefinidos } = require('./prismaErrorTranslator');

const CAMPOS = ['nome', 'matricula', 'email', 'tipo'];

const MENSAGENS = {
  unicidade: {
    matricula: 'Já existe um usuário cadastrado com esta matrícula',
    email: 'Já existe um usuário cadastrado com este e-mail',
  },
  naoEncontrado: 'Usuário não encontrado',
};

function paraEntidade(registro) {
  if (!registro) return null;
  const { id, nome, matricula, email, tipo } = registro;
  return new Usuario({ id, nome, matricula, email, tipo });
}

class UsuarioRepository {
  constructor(db) {
    this.db = db;
  }

  async listar() {
    const registros = await this.db.usuario.findMany({ orderBy: { id: 'asc' } });
    return registros.map(paraEntidade);
  }

  async buscarPorId(id) {
    return paraEntidade(await this.db.usuario.findUnique({ where: { id } }));
  }

  async buscarPorMatricula(matricula) {
    return paraEntidade(await this.db.usuario.findUnique({ where: { matricula } }));
  }

  async buscarPorEmail(email) {
    return paraEntidade(await this.db.usuario.findUnique({ where: { email } }));
  }

  async criar(usuario) {
    return comTraducaoDeErros({ unicidade: MENSAGENS.unicidade }, async () =>
      paraEntidade(await this.db.usuario.create({ data: apenasDefinidos(usuario, CAMPOS) })),
    );
  }

  async atualizar(id, dados) {
    return comTraducaoDeErros(MENSAGENS, async () =>
      paraEntidade(
        await this.db.usuario.update({ where: { id }, data: apenasDefinidos(dados, CAMPOS) }),
      ),
    );
  }

  async remover(id) {
    await comTraducaoDeErros(
      {
        naoEncontrado: MENSAGENS.naoEncontrado,
        vinculo: 'Não é possível remover o usuário porque ele possui empréstimos registrados',
      },
      () => this.db.usuario.delete({ where: { id } }),
    );
  }
}

module.exports = UsuarioRepository;
