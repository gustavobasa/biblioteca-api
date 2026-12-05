const PrazoStrategy = require('./PrazoStrategy');

/** Padrão GoF: STRATEGY (estratégia concreta). Professores têm 14 dias de prazo. */
class PrazoProfessorStrategy extends PrazoStrategy {
  get diasDePrazo() {
    return 14;
  }
}

module.exports = PrazoProfessorStrategy;
