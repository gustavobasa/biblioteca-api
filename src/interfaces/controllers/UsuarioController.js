/**
 * Controller de Usuários.
 * Só cuida de HTTP; as regras ficam no UsuarioService (injetado pelo construtor).
 */
class UsuarioController {
  constructor(usuarioService) {
    this.usuarioService = usuarioService;
  }

  criar = async (req, res) => {
    const usuario = await this.usuarioService.criar(req.validated.body);
    res.status(201).json(usuario);
  };

  listar = async (_req, res) => {
    const usuarios = await this.usuarioService.listar();
    res.status(200).json(usuarios);
  };

  buscarPorId = async (req, res) => {
    const usuario = await this.usuarioService.buscarPorId(req.validated.params.id);
    res.status(200).json(usuario);
  };

  atualizar = async (req, res) => {
    const usuario = await this.usuarioService.atualizar(
      req.validated.params.id,
      req.validated.body,
    );
    res.status(200).json(usuario);
  };

  remover = async (req, res) => {
    await this.usuarioService.remover(req.validated.params.id);
    res.status(200).json({ mensagem: 'Usuário removido com sucesso' });
  };
}

module.exports = UsuarioController;
