const { BusinessRuleError, ValidationError } = require('../../utils/errors');

const ESTOQUE_MAXIMO = 2147483647;

/**
 * Entidade de domínio Livro (DDD).
 * JavaScript puro: não depende de Express, Prisma nem banco de dados.
 */
class Livro {
  constructor({ id, titulo, autor, isbn, categoria, quantidadeDisponivel = 0 }) {
    if (!titulo || !autor || !isbn) {
      throw new ValidationError('Título, autor e ISBN são obrigatórios');
    }
    if (
      !Number.isInteger(quantidadeDisponivel) ||
      quantidadeDisponivel < 0 ||
      quantidadeDisponivel > ESTOQUE_MAXIMO
    ) {
      throw new ValidationError(
        `A quantidade disponível deve ser um inteiro entre zero e ${ESTOQUE_MAXIMO}`,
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
    if (this.quantidadeDisponivel >= ESTOQUE_MAXIMO) {
      throw new BusinessRuleError('O estoque do livro atingiu o limite máximo');
    }
    this.quantidadeDisponivel += 1;
  }
}

module.exports = Livro;
module.exports.ESTOQUE_MAXIMO = ESTOQUE_MAXIMO;
