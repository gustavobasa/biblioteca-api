# Justificativa dos padrões de projeto

## Arquitetura

A organização em camadas aplica a direção de dependências da Clean Architecture e usa entidades de domínio com comportamento. O projeto aplica essas ideias ao gerenciamento de empréstimos escolares, dentro do escopo da disciplina.

| Camada         | Responsabilidade no projeto                                                                                                                                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interface HTTP | O Express recebe a requisição. Rotas chamam o middleware de validação Zod e o controller. Controllers delegam aos services e enviam as respostas. O middleware de erros converte os erros da aplicação em respostas HTTP.                                            |
| Aplicação      | Os services coordenam os casos de uso. Por exemplo, `EmprestimoService.emprestar()` consulta livro, usuário e empréstimos pendentes, aplica regras de domínio, reserva estoque e cria o registro.                                                                    |
| Domínio        | `Livro`, `Usuario` e `Emprestimo` guardam dados e comportamentos do problema. Fábricas e estratégias criam empréstimos com o prazo correspondente. Esses módulos importam JavaScript do domínio e classes de erro compartilhadas, sem depender de Express ou Prisma. |
| Infraestrutura | Os repositories executam consultas Prisma, convertem registros em entidades e traduzem falhas de persistência esperadas. O gerenciador transacional organiza a execução no banco SQLite.                                                                             |

O [composition root](../src/container.js) monta os controllers, services e repositories e injeta suas dependências. Na inicialização padrão, obtém o cliente do Singleton. Os testes de integração podem fornecer ao container um cliente ligado a um banco descartável.

Em empréstimos e devoluções, o caso de uso delega ao [PrismaTransactionManager](../src/infrastructure/database/PrismaTransactionManager.js) por meio de `executar(trabalho)`. O gerenciador abre uma transação interativa com `$transaction` e usa a função recebida do container para criar repositories vinculados ao mesmo cliente `tx`. Se alguma operação lançar um erro, a transação é revertida. Consultas fora desses casos de uso utilizam os repositories montados com o cliente normal.

## Padrões GoF

### Singleton

Criar um `PrismaClient` em cada repository duplicaria os clientes e seus recursos dentro do mesmo processo. [PrismaClientSingleton](../src/infrastructure/database/prismaClient.js) guarda a instância em `static #instance`. A primeira chamada a `getInstance()` cria o cliente e as seguintes devolvem a mesma instância. `disconnect()` encerra a conexão e limpa a referência. [O servidor](../src/server.js) chama esse método ao receber sinais de encerramento.

O cliente padrão é compartilhado por processo. Cada transação fornece seu próprio objeto `tx`, e os testes de integração podem criar um cliente apontado para um banco temporário.

### Factory Method

A criação de um empréstimo precisa montar os mesmos campos para aluno e professor, com políticas de prazo diferentes. [EmprestimoFactory.criar()](../src/domain/factories/EmprestimoFactory.js) reúne os identificadores, a data inicial e o status, e chama o método-fábrica **`criarPrazoStrategy()`** para obter a política de prazo. `EmprestimoAlunoFactory` e `EmprestimoProfessorFactory` sobrescrevem esse método.

O método estático **`paraUsuario(usuario)`** seleciona a fábrica concreta no registro `FABRICAS_POR_TIPO`. A chamada usada pelo service concentra a escolha da fábrica e a montagem do objeto no domínio.

```javascript
const emprestimo = EmprestimoFactory.paraUsuario(usuario).criar({
  livro,
  usuario,
  dataEmprestimo: agora,
});
```

### Strategy

O prazo varia com o tipo de usuário. [PrazoStrategy](../src/domain/strategies/PrazoStrategy.js) implementa o cálculo compartilhado em `calcularDataDevolucao()` e usa a propriedade `diasDePrazo` fornecida pela subclasse. [PrazoAlunoStrategy](../src/domain/strategies/PrazoAlunoStrategy.js) fornece 7 dias e [PrazoProfessorStrategy](../src/domain/strategies/PrazoProfessorStrategy.js) fornece 14. A fábrica usa a mesma chamada para as duas estratégias. Isso concentra a diferença na política de prazo, com o cálculo de datas em um único lugar.

Repository, injeção de dependências e unidade de trabalho são escolhas de organização da infraestrutura e da composição da aplicação. Os três padrões GoF demonstrados aqui são Singleton, Factory Method e Strategy.

## GRASP

| Princípio              | Aplicação no código                                                                                                                                                                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Information Expert** | [Emprestimo](../src/domain/entities/Emprestimo.js) tem a data prevista e o status, por isso responde se há atraso. [Livro](../src/domain/entities/Livro.js) conhece sua disponibilidade. [Usuario](../src/domain/entities/Usuario.js) aplica o limite ao total de pendências consultado pelo service. |
| **Creator**            | [EmprestimoFactory](../src/domain/factories/EmprestimoFactory.js) reúne os dados e a política necessários para criar um `Emprestimo` com a previsão de devolução.                                                                                                                                     |
| **Controller**         | [EmprestimoController](../src/interfaces/controllers/EmprestimoController.js) recebe o evento HTTP validado e delega ao service. [EmprestimoService](../src/application/useCases/EmprestimoService.js) coordena o caso de uso e consulta o domínio.                                                   |
| **Low Coupling**       | O service recebe o repository, o gerenciador de transações e o relógio pelo construtor. Os [testes do service](../tests/application/EmprestimoService.test.js) fornecem implementações de teste pelo mesmo contrato.                                                                                  |
| **High Cohesion**      | [LivroRepository](../src/infrastructure/repositories/LivroRepository.js) reúne o mapeamento e as operações de persistência de livros. [LivroService](../src/application/useCases/LivroService.js) coordena o cadastro, a edição e a unicidade do ISBN.                                                |

## SOLID

- **Single Responsibility Principle.** O controller adapta entrada e saída HTTP, o service coordena o fluxo e o repository concentra acesso ao banco e mapeamento. Alterar a forma de consulta do SQLite, por exemplo, cabe à infraestrutura.
- **Open/Closed Principle.** Uma estratégia de prazo pode especializar `diasDePrazo` preservando o cálculo comum e as regras das outras estratégias. Um novo tipo de usuário pode exigir alterações no enum, na validação HTTP e no registro de fábricas.
- **Liskov Substitution Principle.** No contrato de cálculo, a fábrica pode usar qualquer uma das duas estratégias concretas para receber uma data prevista a partir da data inicial. As estratégias variam o prazo e mantêm a operação e o tipo de retorno esperados. Os [testes de estratégias](../tests/domain/PrazoStrategy.test.js) exercitam as duas substituições.
- **Interface Segregation Principle.** Os consumidores são separados por caso de uso. Por exemplo, `LivroService` usa o repository de livros e `EmprestimoService` recebe o repository de empréstimos para consultas e o gerenciador para as operações transacionais. Essa separação reduz as dependências exigidas dos consumidores. Os repositories concretos mantêm outros métodos usados por diferentes fluxos.
- **Dependency Inversion Principle.** Os casos de uso recebem objetos com as operações de que precisam. O container escolhe os adapters Prisma, e os testes substituem essas dependências sem mudar os services.

Os contratos são definidos por convenção em JavaScript CommonJS. A substituição de uma implementação depende de preservar o comportamento esperado pelo consumidor e é verificada pelos testes.
