/**
 * Tradução dos erros conhecidos do Prisma para os erros da aplicação.
 *
 * Fica na camada de infraestrutura porque só ela conhece os códigos do ORM.
 * Cada operação informa os erros de negócio esperados. Falhas que não são
 * reconhecidas seguem para o tratamento central de erros.
 *
 * Códigos tratados:
 *  - P2002: violação de unicidade (ex.: ISBN repetido)
 *  - P2003: violação de chave estrangeira (ex.: excluir livro com empréstimos)
 *  - P2025: registro necessário não encontrado (ex.: update de id inexistente)
 *  - P1008: operação expirou, como observado sob contenção do SQLite
 */
const {
  BusinessRuleError,
  NotFoundError,
  PersistenceUnavailableError,
} = require('../../utils/errors');

const CodigoPrisma = Object.freeze({
  UNICIDADE: 'P2002',
  CHAVE_ESTRANGEIRA: 'P2003',
  REGISTRO_INEXISTENTE: 'P2025',
  TIMEOUT_OPERACAO: 'P1008',
});

/** Campos envolvidos na violação de unicidade (o Prisma usa array ou string). */
function camposViolados(erro) {
  const alvo = erro.meta?.target;
  if (Array.isArray(alvo)) return alvo;
  return typeof alvo === 'string' ? [alvo] : [];
}

/**
 * @param {Error} erro erro lançado pelo Prisma
 * @param {{ unicidade?: Object<string,string>, vinculo?: string, naoEncontrado?: string }} [mensagens]
 * @returns {Error} erro da aplicação, ou o próprio erro se não for um caso conhecido
 */
function traduzirErroPrisma(erro, mensagens = {}) {
  switch (erro?.code) {
    case CodigoPrisma.UNICIDADE: {
      if (!mensagens.unicidade) return erro;
      const campos = camposViolados(erro);
      const campo = Object.keys(mensagens.unicidade).find((nome) =>
        campos.some((alvo) => alvo.includes(nome)),
      );
      return new BusinessRuleError(
        campo ? mensagens.unicidade[campo] : 'Já existe um registro com estes dados',
      );
    }
    case CodigoPrisma.CHAVE_ESTRANGEIRA:
      return mensagens.vinculo ? new BusinessRuleError(mensagens.vinculo) : erro;
    case CodigoPrisma.REGISTRO_INEXISTENTE:
      return mensagens.naoEncontrado ? new NotFoundError(mensagens.naoEncontrado) : erro;
    case CodigoPrisma.TIMEOUT_OPERACAO:
      return new PersistenceUnavailableError();
    default:
      return erro;
  }
}

/** Executa uma operação do Prisma traduzindo os erros conhecidos. */
async function comTraducaoDeErros(mensagens, operacao) {
  try {
    return await operacao();
  } catch (erro) {
    throw traduzirErroPrisma(erro, mensagens);
  }
}

/** Mantém só os campos informados (atualização parcial). */
function apenasDefinidos(dados, campos) {
  return Object.fromEntries(
    campos.filter((campo) => dados[campo] !== undefined).map((campo) => [campo, dados[campo]]),
  );
}

module.exports = { CodigoPrisma, traduzirErroPrisma, comTraducaoDeErros, apenasDefinidos };
