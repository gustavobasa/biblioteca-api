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
const PrismaTransactionManager = require('./infrastructure/database/PrismaTransactionManager');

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

  // Monta os repositories para um cliente do banco: o Prisma "normal" ou o
  // cliente de uma transação (usado pelo PrismaTransactionManager).
  const criarRepositorios = (db) => ({
    livroRepository: new LivroRepository(db),
    usuarioRepository: new UsuarioRepository(db),
    emprestimoRepository: new EmprestimoRepository(db),
  });

  const { livroRepository, usuarioRepository, emprestimoRepository } = criarRepositorios(prisma);
  const transactionManager = new PrismaTransactionManager(prisma, criarRepositorios);

  const livroService = new LivroService(livroRepository);
  const usuarioService = new UsuarioService(usuarioRepository);
  const emprestimoService = new EmprestimoService({
    emprestimoRepository,
    livroRepository,
    usuarioRepository,
    transactionManager,
  });

  return {
    livroController: new LivroController(livroService),
    usuarioController: new UsuarioController(usuarioService),
    emprestimoController: new EmprestimoController(emprestimoService),
  };
}

module.exports = buildContainer;
