const { BusinessRuleError, ValidationError } = require('../../utils/errors');

/**
 * Entidade de domínio Livro (DDD).
 * JavaScript puro: não depende de Express, Prisma nem banco de dados.
 */
class Livro {
  constructor({ id, titulo, autor, isbn, categoria, quantidadeDisponivel = 0 }) {
    if (!titulo || !autor || !isbn) {
      throw new ValidationError('Título, autor e ISBN são obrigatórios');
    }
    if (!Number.isInteger(quantidadeDisponivel) || quantidadeDisponivel < 0) {
      throw new ValidationError(
        'A quantidade disponível deve ser um inteiro maior ou igual a zero',
      );
    }

    this.id = id;
    this.titulo = titulo;
    this.autor = autor;
    this.isbn = isbn;
    this.categoria = categoria;
    this.quantidadeDisponivel = quantidadeDisponivel;
  }

  temExemplarDisponivel() {
    return this.quantidadeDisponivel > 0;
  }

  /** Chamado ao emprestar: tira um exemplar do estoque. */
  retirarExemplar() {
    if (!this.temExemplarDisponivel()) {
      throw new BusinessRuleError(`Não há exemplares disponíveis do livro "${this.titulo}"`);
    }
    this.quantidadeDisponivel -= 1;
  }

  /** Chamado ao devolver: o exemplar volta para o estoque. */
  devolverExemplar() {
    this.quantidadeDisponivel += 1;
  }
}

module.exports = Livro;
