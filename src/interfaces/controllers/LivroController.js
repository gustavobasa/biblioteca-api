/**
 * Controller de Livros.
 *
 * Responsabilidade única (SRP): receber a requisição HTTP, chamar o service
 * e devolver a resposta com o status certo. Não tem regra de negócio.
 * O service é recebido pelo construtor (injeção de dependência, DIP).
 */
class LivroController {
  constructor(livroService) {
    this.livroService = livroService;
  }

  criar = async (req, res) => {
    const livro = await this.livroService.criar(req.validated.body);
    res.status(201).json(livro);
  };

  listar = async (_req, res) => {
    const livros = await this.livroService.listar();
    res.status(200).json(livros);
  };

  buscarPorId = async (req, res) => {
    const livro = await this.livroService.buscarPorId(req.validated.params.id);
    res.status(200).json(livro);
  };

  atualizar = async (req, res) => {
    const livro = await this.livroService.atualizar(req.validated.params.id, req.validated.body);
    res.status(200).json(livro);
  };

  remover = async (req, res) => {
    await this.livroService.remover(req.validated.params.id);
    res.status(200).json({ mensagem: 'Livro removido com sucesso' });
  };
}

module.exports = LivroController;
