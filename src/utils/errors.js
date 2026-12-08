/**
 * Erros da aplicação.
 *
 * Os services e as entidades lançam estes erros, e o middleware errorHandler
 * converte cada um no status HTTP correto. Assim nenhuma camada de negócio
 * precisa conhecer o Express (baixo acoplamento).
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.details = details;
  }
}

/** 404: recurso não encontrado (ex.: livro com id inexistente). */
class NotFoundError extends AppError {
  constructor(message = 'Recurso não encontrado') {
    super(message, 404);
  }
}

/** 400: dados de entrada inválidos. */
class ValidationError extends AppError {
  constructor(message = 'Dados inválidos', details = undefined) {
    super(message, 400, details);
  }
}

/** 400: uma regra de negócio impediu a operação (ex.: limite de 3 empréstimos). */
class BusinessRuleError extends AppError {
  constructor(message) {
    super(message, 400);
  }
}

/** 503: o banco está temporariamente ocupado. */
class PersistenceUnavailableError extends AppError {
  constructor() {
    super('Banco de dados temporariamente indisponível', 503);
  }
}

module.exports = {
  AppError,
  NotFoundError,
  ValidationError,
  BusinessRuleError,
  PersistenceUnavailableError,
};
