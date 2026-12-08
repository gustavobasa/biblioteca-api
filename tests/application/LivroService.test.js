/**
 * Testes unitários do LivroService.
 *
 * O repository é um MOCK: nenhum teste aqui depende do Prisma ou do SQLite.
 */
const LivroService = require('../../src/application/useCases/LivroService');
const Livro = require('../../src/domain/entities/Livro');
const { NotFoundError, BusinessRuleError, ValidationError } = require('../../src/utils/errors');

const criarRepositorioMock = () => ({
  listar: jest.fn(),
  buscarPorId: jest.fn(),
  buscarPorIsbn: jest.fn(),
  criar: jest.fn(),
  atualizar: jest.fn(),
  remover: jest.fn(),
});

const dadosValidos = {
  titulo: 'Dom Casmurro',
  autor: 'Machado de Assis',
  isbn: '9788535910663',
  categoria: 'Romance',
  quantidadeDisponivel: 3,
};

const livroSalvo = (sobrescrever = {}) => new Livro({ id: 1, ...dadosValidos, ...sobrescrever });

describe('LivroService', () => {
  let repositorio;
  let service;

  beforeEach(() => {
    repositorio = criarRepositorioMock();
    service = new LivroService(repositorio);
  });

  describe('criar', () => {
    it('cria um livro válido e devolve o livro salvo', async () => {
      repositorio.buscarPorIsbn.mockResolvedValue(null);
      repositorio.criar.mockResolvedValue(livroSalvo());

      const livro = await service.criar(dadosValidos);

      expect(repositorio.criar).toHaveBeenCalledWith(expect.objectContaining(dadosValidos));
      expect(livro).toEqual(livroSalvo());
    });

    it('rejeita ISBN já cadastrado sem tentar salvar', async () => {
      repositorio.buscarPorIsbn.mockResolvedValue(livroSalvo());

      await expect(service.criar(dadosValidos)).rejects.toThrow(BusinessRuleError);
      expect(repositorio.criar).not.toHaveBeenCalled();
    });

    it.each([-1, 1.5])('rejeita estoque inválido (%p) sem tentar salvar', async (quantidade) => {
      repositorio.buscarPorIsbn.mockResolvedValue(null);

      await expect(
        service.criar({ ...dadosValidos, quantidadeDisponivel: quantidade }),
      ).rejects.toThrow(ValidationError);
      expect(repositorio.criar).not.toHaveBeenCalled();
    });
  });

  it('lista os livros do repository', async () => {
    repositorio.listar.mockResolvedValue([livroSalvo()]);

    await expect(service.listar()).resolves.toEqual([livroSalvo()]);
  });

  describe('buscarPorId', () => {
    it('devolve o livro encontrado', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());

      await expect(service.buscarPorId(1)).resolves.toEqual(livroSalvo());
      expect(repositorio.buscarPorId).toHaveBeenCalledWith(1);
    });

    it('lança NotFoundError quando o livro não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.buscarPorId(99)).rejects.toThrow(NotFoundError);
    });
  });

  describe('atualizar', () => {
    it('atualiza parcialmente apenas os campos enviados', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());
      repositorio.atualizar.mockResolvedValue(livroSalvo({ quantidadeDisponivel: 5 }));

      const livro = await service.atualizar(1, { quantidadeDisponivel: 5 });

      expect(repositorio.atualizar).toHaveBeenCalledWith(1, { quantidadeDisponivel: 5 });
      expect(livro.quantidadeDisponivel).toBe(5);
    });

    it('lança NotFoundError quando o livro não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.atualizar(99, { titulo: 'Novo' })).rejects.toThrow(NotFoundError);
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('rejeita ISBN que já pertence a outro livro', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());
      repositorio.buscarPorIsbn.mockResolvedValue(livroSalvo({ id: 2, isbn: '9780132350884' }));

      await expect(service.atualizar(1, { isbn: '9780132350884' })).rejects.toThrow(
        BusinessRuleError,
      );
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('permite reenviar o próprio ISBN', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());
      repositorio.buscarPorIsbn.mockResolvedValue(livroSalvo());
      repositorio.atualizar.mockResolvedValue(livroSalvo());

      await expect(service.atualizar(1, { isbn: dadosValidos.isbn })).resolves.toEqual(
        livroSalvo(),
      );
    });

    it('rejeita estoque inválido', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());

      await expect(service.atualizar(1, { quantidadeDisponivel: -2 })).rejects.toThrow(
        ValidationError,
      );
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });
  });

  describe('remover', () => {
    it('remove um livro existente', async () => {
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());
      repositorio.remover.mockResolvedValue(undefined);

      await service.remover(1);

      expect(repositorio.remover).toHaveBeenCalledWith(1);
    });

    it('lança NotFoundError quando o livro não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.remover(99)).rejects.toThrow(NotFoundError);
      expect(repositorio.remover).not.toHaveBeenCalled();
    });

    it('repassa o conflito de integridade referencial (livro com empréstimos)', async () => {
      const conflito = new BusinessRuleError('O livro possui empréstimos registrados');
      repositorio.buscarPorId.mockResolvedValue(livroSalvo());
      repositorio.remover.mockRejectedValue(conflito);

      await expect(service.remover(1)).rejects.toBe(conflito);
    });
  });
});
