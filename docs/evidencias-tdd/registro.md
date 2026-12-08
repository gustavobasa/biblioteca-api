# Registros de TDD e validação

| Arquivo                | Origem e resultado                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `red.txt`              | Arquivo original encontrado vazio, preservado como recebido.                                                                                                                    |
| `green.txt`            | Resumo original do GREEN, com 148 testes aprovados em 11 suítes. O histórico situa a implementação GREEN no commit `c8a774c`.                                                   |
| `red-reproduzido.txt`  | Reprodução posterior de `e66129b` com `git archive` e dependências locais. As três suítes de aplicação falharam ao importar services ausentes. Foram executadas zero asserções. |
| `regressoes-red.txt`   | Regressões novas executadas antes das correções. Houve 9 falhas e 29 aprovações em duas suítes.                                                                                 |
| `regressoes-green.txt` | A mesma seleção após as correções. Os 38 testes passaram nas duas suítes.                                                                                                       |
| `validacao-final.txt`  | Resumo dos testes completos, cobertura e ensaio com quatro processos independentes desta etapa.                                                                                 |

As reproduções registram trechos dos logs reais. Foram omitidos trechos redundantes de mensagens e pilhas que incluíam nomes de contas locais e caminhos absolutos da máquina. Os comandos, nomes das suítes, mensagens de importação e contagens vieram das execuções registradas. Os arquivos originais foram preservados sem anonimização.

Na primeira tentativa do ensaio com quatro processos desta etapa, o caso de limite reutilizou um usuário que já podia ter empréstimo do caso de estoque, e a contagem esperada falhou. A execução registrada usa um usuário exclusivo para o caso de limite e outro arquivo SQLite. O teste provocou uma contenção de cerca de cinco segundos e verificou 503 no empréstimo, na devolução e no ajuste de livro, seguido de recuperação após liberar a escrita.

## Verificações complementares

O Swagger foi regenerado duas vezes com resultado idêntico. Foram verificadas 14 operações e 64 referências internas do OpenAPI 3.0, além do carregamento da interface e do JavaScript de inicialização por HTTP. O relatório LCOV contém os 33 arquivos JavaScript de `src`. A inicialização de `server.js` foi exercitada separadamente via `npm start`.

O SHA-256 de `prisma/dev.db` permaneceu `4cce38b2254202913168bfe584361d99451752f1c6159912e06cc4a4e9c9b433`. A verificação de integridade e a busca por saldos incompatíveis foram executadas sobre uma cópia temporária, com resultado `ok` e zero registros fora da faixa.

## Dependências registradas na auditoria

O `npm audit` apontou 28 entradas, sendo 24 moderadas e quatro altas. As 24 moderadas saíram da seleção `--omit=dev` e envolviam ferramentas como Jest, ESLint, Nodemon e Swagger Autogen. As quatro altas permaneceram por causa da cadeia `@prisma/client → prisma → @prisma/config → deepmerge-ts/effect`. A CLI aparece por um peer opcional de `@prisma/client`. Essa cadeia estava instalada, porém ficou fora do caminho HTTP observado na auditoria.

As versões e o lockfile foram preservados. O upgrade major do Prisma foi adiado porque inclui mudanças de requisitos do Node, configuração, ESM e adaptação do driver SQLite, fora do escopo desta entrega.
