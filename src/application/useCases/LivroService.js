/**
 * Caso de uso: gerenciamento de Livros.
 *
 * Recebe o repository pelo construtor (DIP) e não conhece Express nem Prisma.
 * As validações de dados ficam na entidade Livro (Information Expert); aqui
 * ficam as regras que dependem de consulta, como a unicidade do ISBN.
 */
const Livro = require('../../domain/entities/Livro');
const { NotFoundError, BusinessRuleError } = require('../../utils/errors');

class LivroService {
  constructor(livroRepository) {
    this.livroRepository = livroRepository;
  }

  listar() {
    return this.livroRepository.listar();
  }

  async buscarPorId(id) {
    const livro = await this.livroRepository.buscarPorId(id);
    if (!livro) throw new NotFoundError('Livro não encontrado');
    return livro;
  }

  async criar(dados) {
    const livro = new Livro(dados);
    await this.#garantirIsbnDisponivel(livro.isbn);
    return this.livroRepository.criar(livro);
  }

  async atualizar(id, dados) {
    const atual = await this.buscarPorId(id);
    new Livro({ ...atual, ...dados }); // valida o estado resultante da atualização parcial
    if (dados.isbn !== undefined) await this.#garantirIsbnDisponivel(dados.isbn, id);
    return this.livroRepository.atualizar(id, dados);
  }

  async remover(id) {
    await this.buscarPorId(id);
    await this.livroRepository.remover(id);
  }

  async #garantirIsbnDisponivel(isbn, idDoProprioLivro) {
    const existente = await this.livroRepository.buscarPorIsbn(isbn);
    if (existente && existente.id !== idDoProprioLivro) {
      throw new BusinessRuleError('Já existe um livro cadastrado com este ISBN');
    }
  }
}

module.exports = LivroService;
