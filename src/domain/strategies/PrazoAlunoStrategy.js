const PrazoStrategy = require('./PrazoStrategy');

/** Padrão GoF: STRATEGY (estratégia concreta). Alunos têm 7 dias de prazo. */
class PrazoAlunoStrategy extends PrazoStrategy {
  get diasDePrazo() {
    return 7;
  }
}

module.exports = PrazoAlunoStrategy;
