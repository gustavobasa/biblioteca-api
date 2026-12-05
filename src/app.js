const fs = require('fs');
const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const createRoutes = require('./interfaces/routes');
const { errorHandler, notFoundHandler } = require('./interfaces/middlewares/errorHandler');

const SWAGGER_PATH = path.join(__dirname, '..', 'swagger.json');

/**
 * Configuração do Express.
 *
 * Recebe os controllers prontos (injeção de dependência): o app não sabe
 * como eles foram montados. Isso permite testar as rotas com services falsos.
 */
function createApp(controllers) {
  const app = express();

  app.use(express.json());

  app.get('/', (_req, res) => {
    res.json({ api: 'Biblioteca API', documentacao: '/api-docs' });
  });

  if (fs.existsSync(SWAGGER_PATH)) {
    const swaggerDocument = JSON.parse(fs.readFileSync(SWAGGER_PATH, 'utf-8'));
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  }

  app.use(createRoutes(controllers));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
