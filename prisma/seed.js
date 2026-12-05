/**
 * Popula o banco com dados de exemplo.
 * Rodar: npx prisma db seed
 */
const PrismaClientSingleton = require('../src/infrastructure/database/prismaClient');

const prisma = PrismaClientSingleton.getInstance();

async function main() {
  await prisma.emprestimo.deleteMany();
  await prisma.livro.deleteMany();
  await prisma.usuario.deleteMany();

  await prisma.livro.createMany({
    data: [
      {
        titulo: 'Dom Casmurro',
        autor: 'Machado de Assis',
        isbn: '9788535910663',
        categoria: 'Romance',
        quantidadeDisponivel: 3,
      },
      {
        titulo: 'Clean Code',
        autor: 'Robert C. Martin',
        isbn: '9780132350884',
        categoria: 'Tecnologia',
        quantidadeDisponivel: 2,
      },
      {
        titulo: 'Domain-Driven Design',
        autor: 'Eric Evans',
        isbn: '9780321125217',
        categoria: 'Tecnologia',
        quantidadeDisponivel: 1,
      },
      {
        titulo: 'O Cortiço',
        autor: 'Aluísio Azevedo',
        isbn: '9788508133150',
        categoria: 'Romance',
        quantidadeDisponivel: 4,
      },
    ],
  });

  await prisma.usuario.createMany({
    data: [
      { nome: 'Ana Souza', matricula: '2024001', email: 'ana.souza@exemplo.com', tipo: 'ALUNO' },
      { nome: 'Bruno Lima', matricula: '2024002', email: 'bruno.lima@exemplo.com', tipo: 'ALUNO' },
      {
        nome: 'Carla Mendes',
        matricula: 'PROF001',
        email: 'carla.mendes@exemplo.com',
        tipo: 'PROFESSOR',
      },
    ],
  });

  console.log('Seed concluído: 4 livros e 3 usuários criados.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => PrismaClientSingleton.disconnect());
