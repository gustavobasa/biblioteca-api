# Biblioteca API

API REST para gerenciar o acervo e os empréstimos de uma biblioteca escolar. Trabalho final da disciplina de **Análise e Desenvolvimento de Sistemas II**, do curso de **Sistemas de Informação** da **UniCatólica de Quixadá**.

## Integrantes

- Dherick de Sousa Bomfim
- Gustavo Barros Sampaio

## Objetivo

Cadastrar livros e usuários, controlar a disponibilidade dos exemplares e registrar empréstimos e devoluções. O projeto demonstra como as regras de uma biblioteca escolar podem ser implementadas em uma API, com validação de entrada, persistência e testes automatizados.

## Tecnologias

| Uso                | Tecnologias e versões do projeto                               |
| ------------------ | -------------------------------------------------------------- |
| Execução e HTTP    | Node.js, JavaScript CommonJS, Express 5.3.0 e dotenv 18.0.10   |
| Validação          | Zod 4.6.7                                                      |
| Persistência       | Prisma CLI e Prisma Client 6.19.3 com SQLite                   |
| Documentação       | OpenAPI 3.0, swagger-autogen 2.23.7 e swagger-ui-express 5.0.1 |
| Testes e qualidade | Jest 30.5.2, Supertest 7.3.2, ESLint 8.57.1 e Prettier 3.10.2  |

## Regras de negócio

- Livros e usuários têm operações de cadastro, consulta, edição parcial e exclusão. O ISBN é único entre os livros. Matrícula e e-mail são únicos entre os usuários.
- Um usuário pode ter até **três empréstimos simultâneos ainda sem devolução**. Um empréstimo em atraso bloqueia novos empréstimos, mesmo abaixo do limite.
- Alunos têm **7 dias** para devolver. Professores têm **14 dias**. O empréstimo pendente fica `ATIVO` até o instante do vencimento, inclusive, e passa a ser exibido como `ATRASADO` quando a data prevista já passou. O status efetivo é calculado na consulta. Uma devolução mantém o status `DEVOLVIDO`.
- O empréstimo exige estoque disponível e baixa um exemplar. A devolução repõe um exemplar e pode ocorrer com atraso. A API recusa uma segunda devolução do mesmo empréstimo.
- O saldo disponível é um inteiro de **0 a 2.147.483.647**, inclusive. No `PUT /livros/:id`, enviar `quantidadeDisponivel` define o saldo absoluto. Omitir o campo preserva o saldo, inclusive quando outra requisição registra um empréstimo ou uma devolução.
- O registro do empréstimo ou da devolução e a mudança de estoque ocorrem na mesma transação. As atualizações condicionais protegem o estoque e impedem a duplicação de devolução. Se uma etapa falhar, a transação inteira é revertida.
- Livros e usuários vinculados a qualquer empréstimo retornam HTTP 400 na exclusão, mesmo que o empréstimo já tenha sido devolvido. O vínculo preserva o histórico.

## Arquitetura e estrutura de pastas

As rotas encaminham dados validados aos controllers. Os casos de uso coordenam as regras e recebem repositories por injeção de dependências. As entidades, factories e estratégias de domínio são JavaScript independente de Express e Prisma.

| Caminho                                           | Conteúdo                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/domain/`                                     | Entidades, fábricas de empréstimo e estratégias de prazo                       |
| `src/application/useCases/`                       | Services de livros, usuários e empréstimos                                     |
| `src/infrastructure/`                             | Repositories Prisma, cliente compartilhado e gerenciador de transações         |
| `src/interfaces/`                                 | Rotas HTTP, controllers, validadores Zod e middlewares                         |
| `src/container.js`, `src/app.js`, `src/server.js` | Montagem das dependências, configuração do Express e inicialização do servidor |
| `src/utils/`                                      | Classes de erro compartilhadas                                                 |
| `prisma/`                                         | Schema, migration e seed de demonstração                                       |
| `tests/`                                          | Testes de domínio, aplicação, infraestrutura, HTTP e integração                |
| `docs/`                                           | Justificativa dos padrões, diagramas e evidências de TDD                       |
| `swagger.js`, `swagger.json`                      | Gerador e documento OpenAPI servido pela API                                   |

## Padrões de projeto e princípios

| Padrão                     | Onde                                          | Problema que resolve                                                                                                                                                                    |
| -------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Singleton** (GoF)        | `src/infrastructure/database/prismaClient.js` | Cada `new PrismaClient()` abre um novo pool de conexões. O Singleton garante um único cliente por processo, evitando conexões desnecessárias com o banco.                               |
| **Factory Method** (GoF)   | `src/domain/factories/EmprestimoFactory.js`   | Criar um empréstimo depende do tipo de usuário. `criar()` define os passos e as subclasses de aluno e professor implementam `criarPrazoStrategy()`, então o service não decide o prazo. |
| **Strategy** (GoF)         | `src/domain/strategies/`                      | O prazo varia por tipo de usuário (7 ou 14 dias). Cada regra é uma classe com o mesmo contrato de cálculo, sem `if/else` de prazo espalhado pelos casos de uso.                         |
| **Repository** (GRASP/DDD) | `src/infrastructure/repositories/`            | Os services não conhecem o Prisma: o acesso ao banco e a conversão para entidades de domínio ficam isolados nos repositories, que podem ser trocados por mocks nos testes.              |

**Princípios SOLID no código:**

- **SRP:** controllers só tratam de HTTP, services coordenam as regras e repositories só acessam o banco.
- **OCP:** uma nova regra de prazo entra como uma nova Strategy (e uma nova fábrica), sem alterar as existentes.
- **DIP:** `src/container.js` é o único lugar que instancia as dependências. Controllers, services e repositories as recebem pelo construtor.

A [justificativa dos padrões](docs/padroes-de-projeto.md) detalha os pontos de aplicação de GoF, GRASP e SOLID, a direção das dependências e o papel das transações.

## Instalação e execução

Requisitos: **Node.js 18.18 ou superior** (validado com Node.js 24) e npm. Funciona em Windows, Linux e macOS.

```bash
git clone https://github.com/gustavobasa/biblioteca-api.git
cd biblioteca-api
npm ci
cp .env.example .env          # no PowerShell: Copy-Item .env.example .env
npx prisma generate
npx prisma migrate deploy
```

O `.env.example` configura o banco local `prisma/dev.db` e a porta `3000`.

**Seed opcional, somente para o banco descartável da demonstração.** O comando exclui todos os empréstimos, livros e usuários já cadastrados no banco configurado antes de inserir quatro livros e três usuários de exemplo. Confira o destino em `DATABASE_URL` antes de executá-lo e use um banco sem dados importantes.

```bash
npm run db:seed
```

```bash
npm start
```

Durante o desenvolvimento, use `npm run dev` no lugar de `npm start` para reiniciar o servidor automaticamente. Acesse o [Swagger local](http://localhost:3000/api-docs). Para regenerar o documento a partir de `swagger.js` e das anotações das rotas, execute `npm run swagger`.

## Endpoints e exemplos

As 14 operações de negócio constam no Swagger. O servidor também oferece a rota inicial e a interface da documentação.

| Método | Caminho                      | Finalidade                                                                    |
| ------ | ---------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/`                          | Identificar a API e informar o caminho da documentação                        |
| GET    | `/api-docs/`                 | Abrir a interface Swagger                                                     |
| GET    | `/livros`                    | Listar livros                                                                 |
| POST   | `/livros`                    | Cadastrar livro                                                               |
| GET    | `/livros/:id`                | Consultar livro                                                               |
| PUT    | `/livros/:id`                | Atualizar os campos enviados de um livro                                      |
| DELETE | `/livros/:id`                | Excluir livro sem histórico de empréstimo                                     |
| GET    | `/usuarios`                  | Listar usuários                                                               |
| POST   | `/usuarios`                  | Cadastrar usuário                                                             |
| GET    | `/usuarios/:id`              | Consultar usuário                                                             |
| PUT    | `/usuarios/:id`              | Atualizar os campos enviados de um usuário                                    |
| DELETE | `/usuarios/:id`              | Excluir usuário sem histórico de empréstimo                                   |
| GET    | `/emprestimos`               | Listar empréstimos com filtros opcionais e combináveis `usuarioId` e `status` |
| POST   | `/emprestimos`               | Registrar empréstimo de um livro a um usuário                                 |
| GET    | `/emprestimos/:id`           | Consultar empréstimo pelo ID e ver seu status efetivo                         |
| PUT    | `/emprestimos/:id/devolucao` | Registrar a devolução do exemplar                                             |

Cadastre um livro e um usuário em um banco de demonstração.

```bash
API=http://localhost:3000

curl -fsS "$API/livros" -H 'Content-Type: application/json' \
  -d '{"titulo":"A Hora da Estrela","autor":"Clarice Lispector","isbn":"9788535931989","quantidadeDisponivel":2}'

curl -fsS "$API/usuarios" -H 'Content-Type: application/json' \
  -d '{"nome":"Estudante Exemplo","matricula":"ALUNO-001","email":"aluno001@exemplo.com","tipo":"ALUNO"}'
```

Use os IDs retornados nos cadastros no lugar dos valores ilustrativos. Depois, use o ID retornado pelo empréstimo para registrar a devolução.

```bash
LIVRO_ID=1
USUARIO_ID=1

curl -fsS "$API/emprestimos" -H 'Content-Type: application/json' \
  -d "{\"livroId\":$LIVRO_ID,\"usuarioId\":$USUARIO_ID}"

curl -fsS "$API/emprestimos?usuarioId=$USUARIO_ID&status=ATIVO"

EMPRESTIMO_ID=1
curl -fsS -X PUT "$API/emprestimos/$EMPRESTIMO_ID/devolucao"
```

## Testes, cobertura e TDD

**Funcionalidade desenvolvida com TDD:** as regras de empréstimo do `EmprestimoService`, em especial **"usuário com empréstimo atrasado não pode fazer novo empréstimo"** (teste `bloqueia usuário com empréstimo atrasado` em `tests/application/EmprestimoService.test.js`), além do limite de 3 empréstimos e do controle de estoque. O ciclo vermelho → verde → refatoração está nos commits `e66129b` (RED), `c8a774c` (GREEN) e `944fb14` (REFACTOR), detalhados na tabela abaixo.

```bash
npm test -- --runInBand
npm run test:coverage -- --runInBand
npm run lint
```

A validação registrou **178 testes aprovados em 11 suítes**, com **96,98%** de statements, **91,50%** de branches, **97,93%** de functions e **96,81%** de lines. A coleta inclui os **33 arquivos JavaScript de `src/`**. A suíte de integração executa migrations em um SQLite temporário, separado do banco de desenvolvimento. A auditoria também exercitou rollback e concorrência em quatro processos HTTP independentes. [Registro da validação](docs/evidencias-tdd/validacao-final.txt)

| Ciclo     | Evidências                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Services  | No [RED `e66129b`](https://github.com/gustavobasa/biblioteca-api/commit/e66129b500d35d2accea035bc50b904d90c1c709) os testes foram escritos antes do código e falharam porque os services ainda não existiam ([execução registrada](docs/evidencias-tdd/red-reproduzido.txt)). O [GREEN `c8a774c`](https://github.com/gustavobasa/biblioteca-api/commit/c8a774cdcda53fd4e420a16d5a64a278b020da47) implementou os services e tem [resumo original](docs/evidencias-tdd/green.txt) de 148 testes aprovados. O [REFACTOR `944fb14`](https://github.com/gustavobasa/biblioteca-api/commit/944fb1425f36991a81a1619ee9e98538de2d5fcc) reduziu a duplicação na verificação de unicidade de usuários. |
| Auditoria | O commit [`a716da6`](https://github.com/gustavobasa/biblioteca-api/commit/a716da6d6fc6fd752b425fc9422ddd8e26ef746a) adicionou regressões com [9 falhas e 29 aprovações](docs/evidencias-tdd/regressoes-red.txt) antes das correções. Um dos testes enviava estoque acima do máximo e esperava HTTP 400 e ausência de gravação. Antes, a API retornava 500 e o valor podia ficar gravado. O commit [`99e0565`](https://github.com/gustavobasa/biblioteca-api/commit/99e056544ae51561b4dec006c898764884757b6c) aplicou o limite compartilhado e protegeu o incremento transacional. A mesma seleção terminou com [38 aprovações](docs/evidencias-tdd/regressoes-green.txt).                    |

Os [registros de TDD](docs/evidencias-tdd/registro.md) descrevem a origem de cada evidência. Os links para commits da branch ficam disponíveis no GitHub após a publicação. No clone local, os identificadores podem ser consultados com `git show`.

## Diagramas

### Classes do domínio

![Diagrama UML de Livro, Usuario, Emprestimo, fábricas e estratégias](docs/diagrama-classes.svg)

[Versão PNG](docs/diagrama-classes.png)

### Arquitetura

![Diagrama da execução HTTP, direção das dependências e repositories transacionais](docs/diagrama-arquitetura.svg)

[Versão PNG](docs/diagrama-arquitetura.png). Os dois arquivos SVG são fontes editáveis.

## Limitações conhecidas

- O SQLite atende à demonstração local, com concorrência de escrita limitada. Nas situações reproduzidas de contenção prolongada, operações afetadas retornaram HTTP 503.
- Escritas feitas diretamente no banco por ferramentas externas ficam fora das validações da aplicação.
- O escopo é uma demonstração acadêmica local. A API opera sem autenticação ou autorização.
