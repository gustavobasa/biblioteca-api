const { Router } = require('express');
const livroRoutes = require('./livroRoutes');
const usuarioRoutes = require('./usuarioRoutes');
const emprestimoRoutes = require('./emprestimoRoutes');

/** Junta as rotas de todos os recursos. */
function createRoutes({ livroController, usuarioController, emprestimoController }) {
  const router = Router();
  router.use(livroRoutes(livroController));
  router.use(usuarioRoutes(usuarioController));
  router.use(emprestimoRoutes(emprestimoController));
  return router;
}

module.exports = createRoutes;
