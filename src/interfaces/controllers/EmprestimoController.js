/**
 * Controller de Empréstimos.
 * As regras (limite de 3 livros, bloqueio por atraso, prazo por tipo de
 * usuário, estoque) ficam todas no EmprestimoService.
 */
class EmprestimoController {
  constructor(emprestimoService) {
    this.emprestimoService = emprestimoService;
  }

  emprestar = async (req, res) => {
    const emprestimo = await this.emprestimoService.emprestar(req.validated.body);
    res.status(201).json(emprestimo);
  };

  devolver = async (req, res) => {
    const emprestimo = await this.emprestimoService.devolver(req.validated.params.id);
    res.status(200).json(emprestimo);
  };

  listar = async (req, res) => {
    const emprestimos = await this.emprestimoService.listar(req.validated.query);
    res.status(200).json(emprestimos);
  };

  buscarPorId = async (req, res) => {
    const emprestimo = await this.emprestimoService.buscarPorId(req.validated.params.id);
    res.status(200).json(emprestimo);
  };
}

module.exports = EmprestimoController;
