/**
 * Caso de uso: gerenciamento de Usuários.
 *
 * Recebe o repository pelo construtor (DIP) e não conhece Express nem Prisma.
 * A entidade Usuario valida os dados e o tipo; aqui ficam as regras que
 * dependem de consulta: matrícula e e-mail únicos.
 */
const { Usuario } = require('../../domain/entities/Usuario');
const { NotFoundError, BusinessRuleError } = require('../../utils/errors');

class UsuarioService {
  constructor(usuarioRepository) {
    this.usuarioRepository = usuarioRepository;
  }

  listar() {
    return this.usuarioRepository.listar();
  }

  async buscarPorId(id) {
    const usuario = await this.usuarioRepository.buscarPorId(id);
    if (!usuario) throw new NotFoundError('Usuário não encontrado');
    return usuario;
  }

  async criar(dados) {
    const usuario = new Usuario(dados);
    await this.#garantirDadosUnicos(usuario);
    return this.usuarioRepository.criar(usuario);
  }

  async atualizar(id, dados) {
    const atual = await this.buscarPorId(id);
    new Usuario({ ...atual, ...dados }); // valida o estado resultante da atualização parcial
    await this.#garantirDadosUnicos(dados, id);
    return this.usuarioRepository.atualizar(id, dados);
  }

  async remover(id) {
    await this.buscarPorId(id);
    await this.usuarioRepository.remover(id);
  }

  async #garantirDadosUnicos({ matricula, email }, idDoProprioUsuario) {
    if (matricula !== undefined) {
      const existente = await this.usuarioRepository.buscarPorMatricula(matricula);
      if (existente && existente.id !== idDoProprioUsuario) {
        throw new BusinessRuleError('Já existe um usuário cadastrado com esta matrícula');
      }
    }
    if (email !== undefined) {
      const existente = await this.usuarioRepository.buscarPorEmail(email);
      if (existente && existente.id !== idDoProprioUsuario) {
        throw new BusinessRuleError('Já existe um usuário cadastrado com este e-mail');
      }
    }
  }
}

module.exports = UsuarioService;
