/**
 * Testes unitários do EmprestimoService.
 *
 * Repositories e gerenciador de transações são MOCKS. Os repositories usados
 * DENTRO da transação ("tx") são objetos diferentes dos usados fora dela,
 * para provar que toda escrita acontece na mesma unidade transacional.
 */
const EmprestimoService = require('../../src/application/useCases/EmprestimoService');
const Livro = require('../../src/domain/entities/Livro');
const { Usuario } = require('../../src/domain/entities/Usuario');
const { Emprestimo, StatusEmprestimo } = require('../../src/domain/entities/Emprestimo');
const { EmprestimoFactory } = require('../../src/domain/factories/EmprestimoFactory');
const { NotFoundError, BusinessRuleError } = require('../../src/utils/errors');

const DIA = 24 * 60 * 60 * 1000;
const AGORA = new Date('2026-12-08T12:00:00.000Z');
const diasDepois = (dias) => new Date(AGORA.getTime() + dias * DIA);

const criarRepositorios = () => ({
  livroRepository: {
    buscarPorId: jest.fn(),
    decrementarEstoque: jest.fn(),
    incrementarEstoque: jest.fn(),
  },
  usuarioRepository: {
    buscarPorId: jest.fn(),
  },
  emprestimoRepository: {
    listar: jest.fn(),
    buscarPorId: jest.fn(),
    listarPendentesPorUsuario: jest.fn(),
    criar: jest.fn(),
    registrarDevolucao: jest.fn(),
  },
});

const novoLivro = (sobrescrever = {}) =>
  new Livro({
    id: 10,
    titulo: 'Clean Code',
    autor: 'Robert C. Martin',
    isbn: '9780132350884',
    quantidadeDisponivel: 2,
    ...sobrescrever,
  });

const novoUsuario = (tipo = 'ALUNO') =>
  new Usuario({ id: 1, nome: 'Ana', matricula: '2024001', email: 'ana@x.com', tipo });

const novoEmprestimo = (sobrescrever = {}) =>
  new Emprestimo({
    id: 50,
    livroId: 10,
    usuarioId: 1,
    dataEmprestimo: diasDepois(-3),
    dataDevolucaoPrevista: diasDepois(4),
    ...sobrescrever,
  });

const emprestimoAtrasado = (sobrescrever = {}) =>
  novoEmprestimo({
    dataEmprestimo: diasDepois(-10),
    dataDevolucaoPrevista: diasDepois(-3),
    status: StatusEmprestimo.ATIVO,
    ...sobrescrever,
  });

describe('EmprestimoService', () => {
  let repos;
  let tx;
  let transactionManager;
  let service;

  beforeEach(() => {
    repos = criarRepositorios();
    tx = criarRepositorios();
    transactionManager = { executar: jest.fn((trabalho) => trabalho(tx)) };
    service = new EmprestimoService({
      emprestimoRepository: repos.emprestimoRepository,
      transactionManager,
      relogio: () => new Date(AGORA),
    });
  });

  afterEach(() => jest.restoreAllMocks());

  describe('emprestar', () => {
    const prepararEmprestimoValido = ({ usuario = novoUsuario(), livro = novoLivro() } = {}) => {
      tx.usuarioRepository.buscarPorId.mockResolvedValue(usuario);
      tx.livroRepository.buscarPorId.mockResolvedValue(livro);
      tx.emprestimoRepository.listarPendentesPorUsuario.mockResolvedValue([]);
      tx.livroRepository.decrementarEstoque.mockResolvedValue(true);
      tx.emprestimoRepository.criar.mockImplementation(async (emprestimo) =>
        Object.assign(new Emprestimo(emprestimo), { id: 77 }),
      );
    };

    it('realiza o empréstimo dentro de uma única transação', async () => {
      prepararEmprestimoValido();

      const emprestimo = await service.emprestar({ livroId: 10, usuarioId: 1 });

      expect(transactionManager.executar).toHaveBeenCalledTimes(1);
      expect(emprestimo).toMatchObject({
        id: 77,
        livroId: 10,
        usuarioId: 1,
        status: StatusEmprestimo.ATIVO,
        dataDevolucao: null,
      });
      expect(emprestimo.dataEmprestimo).toEqual(AGORA);
      expect(tx.livroRepository.decrementarEstoque).toHaveBeenCalledWith(10);
      expect(tx.emprestimoRepository.criar).toHaveBeenCalledTimes(1);
      expect(repos.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('aplica prazo de 7 dias para alunos', async () => {
      prepararEmprestimoValido({ usuario: novoUsuario('ALUNO') });

      const emprestimo = await service.emprestar({ livroId: 10, usuarioId: 1 });

      expect(emprestimo.dataDevolucaoPrevista).toEqual(diasDepois(7));
    });

    it('aplica prazo de 14 dias para professores', async () => {
      prepararEmprestimoValido({ usuario: novoUsuario('PROFESSOR') });

      const emprestimo = await service.emprestar({ livroId: 10, usuarioId: 1 });

      expect(emprestimo.dataDevolucaoPrevista).toEqual(diasDepois(14));
    });

    it('reutiliza a EmprestimoFactory (Factory Method + Strategy) para criar o empréstimo', async () => {
      const usuario = novoUsuario('PROFESSOR');
      prepararEmprestimoValido({ usuario });
      const paraUsuario = jest.spyOn(EmprestimoFactory, 'paraUsuario');

      await service.emprestar({ livroId: 10, usuarioId: 1 });

      expect(paraUsuario).toHaveBeenCalledWith(usuario);
    });

    it('reduz o estoque do livro emprestado', async () => {
      prepararEmprestimoValido();

      await service.emprestar({ livroId: 10, usuarioId: 1 });

      expect(tx.livroRepository.decrementarEstoque).toHaveBeenCalledWith(10);
    });

    it('bloqueia quando não há exemplares disponíveis', async () => {
      prepararEmprestimoValido({ livro: novoLivro({ quantidadeDisponivel: 0 }) });

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toThrow(
        /exemplares disponíveis/,
      );
      expect(tx.livroRepository.decrementarEstoque).not.toHaveBeenCalled();
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('bloqueia quando o estoque acabou concorrentemente (decremento condicional falhou)', async () => {
      prepararEmprestimoValido();
      tx.livroRepository.decrementarEstoque.mockResolvedValue(false);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toThrow(
        BusinessRuleError,
      );
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('bloqueia o quarto empréstimo simultâneo', async () => {
      prepararEmprestimoValido();
      tx.emprestimoRepository.listarPendentesPorUsuario.mockResolvedValue([
        novoEmprestimo({ id: 1 }),
        novoEmprestimo({ id: 2 }),
        novoEmprestimo({ id: 3 }),
      ]);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toThrow(/limite/i);
      expect(tx.livroRepository.decrementarEstoque).not.toHaveBeenCalled();
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('permite o terceiro empréstimo simultâneo', async () => {
      prepararEmprestimoValido();
      tx.emprestimoRepository.listarPendentesPorUsuario.mockResolvedValue([
        novoEmprestimo({ id: 1 }),
        novoEmprestimo({ id: 2 }),
      ]);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).resolves.toBeInstanceOf(
        Emprestimo,
      );
    });

    it('bloqueia usuário com empréstimo atrasado', async () => {
      prepararEmprestimoValido();
      tx.emprestimoRepository.listarPendentesPorUsuario.mockResolvedValue([
        emprestimoAtrasado({ status: StatusEmprestimo.ATRASADO }),
      ]);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toThrow(/atras/i);
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('identifica atraso pela data prevista mesmo com status persistido ATIVO', async () => {
      prepararEmprestimoValido();
      tx.emprestimoRepository.listarPendentesPorUsuario.mockResolvedValue([emprestimoAtrasado()]);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toThrow(/atras/i);
      expect(tx.livroRepository.decrementarEstoque).not.toHaveBeenCalled();
    });

    it('lança NotFoundError quando o livro não existe', async () => {
      prepararEmprestimoValido();
      tx.livroRepository.buscarPorId.mockResolvedValue(null);

      await expect(service.emprestar({ livroId: 999, usuarioId: 1 })).rejects.toThrow(
        NotFoundError,
      );
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('lança NotFoundError quando o usuário não existe', async () => {
      prepararEmprestimoValido();
      tx.usuarioRepository.buscarPorId.mockResolvedValue(null);

      await expect(service.emprestar({ livroId: 10, usuarioId: 999 })).rejects.toThrow(
        NotFoundError,
      );
      expect(tx.emprestimoRepository.criar).not.toHaveBeenCalled();
    });

    it('propaga falha de persistência do empréstimo para a transação desfazer o estoque', async () => {
      prepararEmprestimoValido();
      const falha = new Error('falha ao gravar');
      tx.emprestimoRepository.criar.mockRejectedValue(falha);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toBe(falha);
      // o decremento aconteceu na MESMA transação que falhou -> será revertido
      expect(tx.livroRepository.decrementarEstoque).toHaveBeenCalledTimes(1);
    });

    it('propaga falha da própria transação', async () => {
      const falha = new Error('banco indisponível');
      transactionManager.executar.mockRejectedValue(falha);

      await expect(service.emprestar({ livroId: 10, usuarioId: 1 })).rejects.toBe(falha);
    });
  });

  describe('listar', () => {
    it('sem filtros devolve todos com o status calculado pela data', async () => {
      repos.emprestimoRepository.listar.mockResolvedValue([
        novoEmprestimo({ id: 1 }),
        emprestimoAtrasado({ id: 2 }),
      ]);

      const lista = await service.listar();

      expect(repos.emprestimoRepository.listar).toHaveBeenCalledWith({
        usuarioId: undefined,
        statusPersistidos: undefined,
      });
      expect(lista.map((e) => [e.id, e.status])).toEqual([
        [1, StatusEmprestimo.ATIVO],
        [2, StatusEmprestimo.ATRASADO],
      ]);
    });

    it('filtra por usuário e status DEVOLVIDO direto no repository', async () => {
      repos.emprestimoRepository.listar.mockResolvedValue([]);

      await service.listar({ status: StatusEmprestimo.DEVOLVIDO, usuarioId: 1 });

      expect(repos.emprestimoRepository.listar).toHaveBeenCalledWith({
        usuarioId: 1,
        statusPersistidos: [StatusEmprestimo.DEVOLVIDO],
      });
    });

    it('filtro ATRASADO inclui empréstimos vencidos ainda persistidos como ATIVO', async () => {
      repos.emprestimoRepository.listar.mockResolvedValue([
        novoEmprestimo({ id: 1 }),
        emprestimoAtrasado({ id: 2 }),
      ]);

      const lista = await service.listar({ status: StatusEmprestimo.ATRASADO });

      expect(repos.emprestimoRepository.listar).toHaveBeenCalledWith({
        usuarioId: undefined,
        statusPersistidos: [StatusEmprestimo.ATIVO, StatusEmprestimo.ATRASADO],
      });
      expect(lista.map((e) => e.id)).toEqual([2]);
      expect(lista[0].status).toBe(StatusEmprestimo.ATRASADO);
    });

    it('filtro ATIVO exclui empréstimos vencidos', async () => {
      repos.emprestimoRepository.listar.mockResolvedValue([
        novoEmprestimo({ id: 1 }),
        emprestimoAtrasado({ id: 2 }),
      ]);

      const lista = await service.listar({ status: StatusEmprestimo.ATIVO });

      expect(lista.map((e) => e.id)).toEqual([1]);
    });
  });

  describe('buscarPorId', () => {
    it('devolve o empréstimo com o status calculado', async () => {
      repos.emprestimoRepository.buscarPorId.mockResolvedValue(emprestimoAtrasado());

      const emprestimo = await service.buscarPorId(50);

      expect(repos.emprestimoRepository.buscarPorId).toHaveBeenCalledWith(50);
      expect(emprestimo.status).toBe(StatusEmprestimo.ATRASADO);
    });

    it('lança NotFoundError quando o empréstimo não existe', async () => {
      repos.emprestimoRepository.buscarPorId.mockResolvedValue(null);

      await expect(service.buscarPorId(999)).rejects.toThrow(NotFoundError);
    });
  });

  describe('devolver', () => {
    const prepararDevolucao = (emprestimo = novoEmprestimo()) => {
      tx.emprestimoRepository.buscarPorId.mockResolvedValue(emprestimo);
      tx.emprestimoRepository.registrarDevolucao.mockResolvedValue(true);
      tx.livroRepository.incrementarEstoque.mockResolvedValue(true);
    };

    it('registra a devolução, a data e o status DEVOLVIDO na mesma transação', async () => {
      prepararDevolucao();

      const emprestimo = await service.devolver(50);

      expect(transactionManager.executar).toHaveBeenCalledTimes(1);
      expect(emprestimo.status).toBe(StatusEmprestimo.DEVOLVIDO);
      expect(emprestimo.dataDevolucao).toEqual(AGORA);
      expect(tx.emprestimoRepository.registrarDevolucao).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 50,
          status: StatusEmprestimo.DEVOLVIDO,
          dataDevolucao: AGORA,
        }),
      );
      expect(repos.emprestimoRepository.registrarDevolucao).not.toHaveBeenCalled();
    });

    it('aumenta o estoque do livro devolvido', async () => {
      prepararDevolucao();

      await service.devolver(50);

      expect(tx.livroRepository.incrementarEstoque).toHaveBeenCalledWith(10);
    });

    it('bloqueia devolução duplicada sem mexer no estoque', async () => {
      prepararDevolucao(
        novoEmprestimo({ status: StatusEmprestimo.DEVOLVIDO, dataDevolucao: diasDepois(-1) }),
      );

      await expect(service.devolver(50)).rejects.toThrow(BusinessRuleError);
      expect(tx.emprestimoRepository.registrarDevolucao).not.toHaveBeenCalled();
      expect(tx.livroRepository.incrementarEstoque).not.toHaveBeenCalled();
    });

    it('bloqueia devolução duplicada concorrente (atualização condicional falhou)', async () => {
      prepararDevolucao();
      tx.emprestimoRepository.registrarDevolucao.mockResolvedValue(false);

      await expect(service.devolver(50)).rejects.toThrow(/já foi devolvido/);
      expect(tx.livroRepository.incrementarEstoque).not.toHaveBeenCalled();
    });

    it('permite devolver um empréstimo atrasado', async () => {
      prepararDevolucao(emprestimoAtrasado());

      const emprestimo = await service.devolver(50);

      expect(emprestimo.status).toBe(StatusEmprestimo.DEVOLVIDO);
      expect(tx.livroRepository.incrementarEstoque).toHaveBeenCalledWith(10);
    });

    it('lança NotFoundError quando o empréstimo não existe', async () => {
      tx.emprestimoRepository.buscarPorId.mockResolvedValue(null);

      await expect(service.devolver(999)).rejects.toThrow(NotFoundError);
      expect(tx.livroRepository.incrementarEstoque).not.toHaveBeenCalled();
    });

    it('recusa a devolução quando o saldo está no limite máximo', async () => {
      prepararDevolucao();
      tx.livroRepository.incrementarEstoque.mockResolvedValue(false);

      await expect(service.devolver(50)).rejects.toThrow(/estoque.*limite máximo/);
      expect(tx.emprestimoRepository.registrarDevolucao).toHaveBeenCalledTimes(1);
    });

    it('propaga falha ao devolver o exemplar para a transação desfazer a devolução', async () => {
      prepararDevolucao();
      const falha = new Error('falha ao gravar estoque');
      tx.livroRepository.incrementarEstoque.mockRejectedValue(falha);

      await expect(service.devolver(50)).rejects.toBe(falha);
      expect(tx.emprestimoRepository.registrarDevolucao).toHaveBeenCalledTimes(1);
    });
  });
});
