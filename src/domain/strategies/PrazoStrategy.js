/**
 * Padrão GoF: STRATEGY (interface da estratégia)
 *
 * Problema: o prazo de devolução muda conforme o tipo de usuário
 * (professor tem prazo maior que aluno). Sem o padrão, isso viraria um
 * if/else espalhado pelo código, e cada novo tipo exigiria mexer nele.
 *
 * Solução: cada regra de prazo é uma classe separada com o mesmo método,
 * calcularDataDevolucao(). Quem usa só conhece esta interface.
 * A fábrica associa cada tipo de usuário à estratégia de prazo correspondente.
 * Open/Closed: uma nova regra de prazo é uma nova subclasse; as estratégias
 * existentes e o cálculo comum (calcularDataDevolucao) não precisam mudar.
 */
const MS_POR_DIA = 24 * 60 * 60 * 1000;

class PrazoStrategy {
  /** Quantidade de dias de prazo. Cada estratégia concreta define o seu. */
  get diasDePrazo() {
    throw new Error('As subclasses de PrazoStrategy devem definir diasDePrazo');
  }

  calcularDataDevolucao(dataEmprestimo = new Date()) {
    return new Date(new Date(dataEmprestimo).getTime() + this.diasDePrazo * MS_POR_DIA);
  }
}

module.exports = PrazoStrategy;
