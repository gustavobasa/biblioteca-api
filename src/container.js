/**
 * Composition Root (injeção de dependência).
 *
 * É o ÚNICO lugar que usa "new" para montar as dependências:
 *   Prisma (Singleton) -> Repositories -> Services -> Controllers
 *
 * As outras classes recebem o que precisam pelo construtor e não sabem de
 * onde veio (princípio da Inversão de Dependência, o "D" do SOLID).
 */
const PrismaClientSingleton = require('./infrastructure/database/prismaClient');

// Repositories (Integrante B)
const LivroRepository = require('./infrastructure/repositories/LivroRepository');
const UsuarioRepository = require('./infrastructure/repositories/UsuarioRepository');
const EmprestimoRepository = require('./infrastructure/repositories/EmprestimoRepository');

// Services / Use Cases (Integrante B)
const LivroService = require('./application/useCases/LivroService');
const UsuarioService = require('./application/useCases/UsuarioService');
const EmprestimoService = require('./application/useCases/EmprestimoService');

// Controllers (Integrante A)
const LivroController = require('./interfaces/controllers/LivroController');
const UsuarioController = require('./interfaces/controllers/UsuarioController');
const EmprestimoController = require('./interfaces/controllers/EmprestimoController');

function buildContainer() {
  const prisma = PrismaClientSingleton.getInstance();

  const livroRepository = new LivroRepository(prisma);
  const usuarioRepository = new UsuarioRepository(prisma);
  const emprestimoRepository = new EmprestimoRepository(prisma);

  const livroService = new LivroService(livroRepository);
  const usuarioService = new UsuarioService(usuarioRepository);
  const emprestimoService = new EmprestimoService({
    emprestimoRepository,
    livroRepository,
    usuarioRepository,
  });

  return {
    livroController: new LivroController(livroService),
    usuarioController: new UsuarioController(usuarioService),
    emprestimoController: new EmprestimoController(emprestimoService),
  };
}

module.exports = buildContainer;
