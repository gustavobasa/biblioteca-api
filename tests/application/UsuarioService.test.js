/**
 * Testes unitários do UsuarioService.
 *
 * O repository é um MOCK: nenhum teste aqui depende do Prisma ou do SQLite.
 */
const UsuarioService = require('../../src/application/useCases/UsuarioService');
const { Usuario } = require('../../src/domain/entities/Usuario');
const { NotFoundError, BusinessRuleError, ValidationError } = require('../../src/utils/errors');

const criarRepositorioMock = () => ({
  listar: jest.fn(),
  buscarPorId: jest.fn(),
  buscarPorMatricula: jest.fn(),
  buscarPorEmail: jest.fn(),
  criar: jest.fn(),
  atualizar: jest.fn(),
  remover: jest.fn(),
});

const dadosValidos = {
  nome: 'Ana Souza',
  matricula: '2024001',
  email: 'ana.souza@exemplo.com',
  tipo: 'ALUNO',
};

const usuarioSalvo = (sobrescrever = {}) =>
  new Usuario({ id: 1, ...dadosValidos, ...sobrescrever });

describe('UsuarioService', () => {
  let repositorio;
  let service;

  beforeEach(() => {
    repositorio = criarRepositorioMock();
    repositorio.buscarPorMatricula.mockResolvedValue(null);
    repositorio.buscarPorEmail.mockResolvedValue(null);
    service = new UsuarioService(repositorio);
  });

  describe('criar', () => {
    it('cria um usuário válido e devolve o usuário salvo', async () => {
      repositorio.criar.mockResolvedValue(usuarioSalvo());

      const usuario = await service.criar(dadosValidos);

      expect(repositorio.criar).toHaveBeenCalledWith(expect.objectContaining(dadosValidos));
      expect(usuario).toEqual(usuarioSalvo());
    });

    it('rejeita matrícula já cadastrada', async () => {
      repositorio.buscarPorMatricula.mockResolvedValue(usuarioSalvo({ id: 2 }));

      await expect(service.criar(dadosValidos)).rejects.toThrow(BusinessRuleError);
      expect(repositorio.criar).not.toHaveBeenCalled();
    });

    it('rejeita e-mail já cadastrado', async () => {
      repositorio.buscarPorEmail.mockResolvedValue(usuarioSalvo({ id: 2 }));

      await expect(service.criar(dadosValidos)).rejects.toThrow(BusinessRuleError);
      expect(repositorio.criar).not.toHaveBeenCalled();
    });

    it('rejeita tipo de usuário inválido', async () => {
      await expect(service.criar({ ...dadosValidos, tipo: 'DIRETOR' })).rejects.toThrow(
        ValidationError,
      );
      expect(repositorio.criar).not.toHaveBeenCalled();
    });
  });

  it('lista os usuários do repository', async () => {
    repositorio.listar.mockResolvedValue([usuarioSalvo()]);

    await expect(service.listar()).resolves.toEqual([usuarioSalvo()]);
  });

  describe('buscarPorId', () => {
    it('devolve o usuário encontrado', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());

      await expect(service.buscarPorId(1)).resolves.toEqual(usuarioSalvo());
    });

    it('lança NotFoundError quando o usuário não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.buscarPorId(99)).rejects.toThrow(NotFoundError);
    });
  });

  describe('atualizar', () => {
    it('atualiza parcialmente apenas os campos enviados', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());
      repositorio.atualizar.mockResolvedValue(usuarioSalvo({ tipo: 'PROFESSOR' }));

      const usuario = await service.atualizar(1, { tipo: 'PROFESSOR' });

      expect(repositorio.atualizar).toHaveBeenCalledWith(1, { tipo: 'PROFESSOR' });
      expect(usuario.tipo).toBe('PROFESSOR');
    });

    it('lança NotFoundError quando o usuário não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.atualizar(99, { nome: 'Novo' })).rejects.toThrow(NotFoundError);
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('rejeita matrícula que pertence a outro usuário', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());
      repositorio.buscarPorMatricula.mockResolvedValue(usuarioSalvo({ id: 2, matricula: 'X' }));

      await expect(service.atualizar(1, { matricula: 'X' })).rejects.toThrow(BusinessRuleError);
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('rejeita e-mail que pertence a outro usuário', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());
      repositorio.buscarPorEmail.mockResolvedValue(usuarioSalvo({ id: 2, email: 'b@x.com' }));

      await expect(service.atualizar(1, { email: 'b@x.com' })).rejects.toThrow(BusinessRuleError);
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });

    it('permite reenviar a própria matrícula e o próprio e-mail', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());
      repositorio.buscarPorMatricula.mockResolvedValue(usuarioSalvo());
      repositorio.buscarPorEmail.mockResolvedValue(usuarioSalvo());
      repositorio.atualizar.mockResolvedValue(usuarioSalvo());

      await expect(
        service.atualizar(1, { matricula: dadosValidos.matricula, email: dadosValidos.email }),
      ).resolves.toEqual(usuarioSalvo());
    });

    it('rejeita tipo de usuário inválido', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());

      await expect(service.atualizar(1, { tipo: 'DIRETOR' })).rejects.toThrow(ValidationError);
      expect(repositorio.atualizar).not.toHaveBeenCalled();
    });
  });

  describe('remover', () => {
    it('remove um usuário existente', async () => {
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());

      await service.remover(1);

      expect(repositorio.remover).toHaveBeenCalledWith(1);
    });

    it('lança NotFoundError quando o usuário não existe', async () => {
      repositorio.buscarPorId.mockResolvedValue(null);

      await expect(service.remover(99)).rejects.toThrow(NotFoundError);
      expect(repositorio.remover).not.toHaveBeenCalled();
    });

    it('repassa o conflito de integridade referencial (usuário com empréstimos)', async () => {
      const conflito = new BusinessRuleError('O usuário possui empréstimos registrados');
      repositorio.buscarPorId.mockResolvedValue(usuarioSalvo());
      repositorio.remover.mockRejectedValue(conflito);

      await expect(service.remover(1)).rejects.toBe(conflito);
    });
  });
});
