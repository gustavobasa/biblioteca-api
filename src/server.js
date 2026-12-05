require('dotenv').config({ quiet: true });

const createApp = require('./app');
const buildContainer = require('./container');
const PrismaClientSingleton = require('./infrastructure/database/prismaClient');

const PORT = process.env.PORT || 3000;

const app = createApp(buildContainer());

const server = app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Swagger em http://localhost:${PORT}/api-docs`);
});

async function encerrar() {
  server.close();
  await PrismaClientSingleton.disconnect();
  process.exit(0);
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
