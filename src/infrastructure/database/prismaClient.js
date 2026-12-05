/**
 * Padrão GoF: SINGLETON
 *
 * Problema: cada "new PrismaClient()" abre um novo pool de conexões com o
 * banco. Se cada repository criasse o seu, a aplicação abriria conexões
 * desnecessárias e poderia esgotar o banco.
 *
 * Solução: esta classe garante que exista UMA única instância do
 * PrismaClient em toda a aplicação, acessada por getInstance().
 */
const { PrismaClient } = require('@prisma/client');

class PrismaClientSingleton {
  static #instance = null;

  constructor() {
    throw new Error('Use PrismaClientSingleton.getInstance() em vez de "new"');
  }

  static getInstance() {
    if (!PrismaClientSingleton.#instance) {
      PrismaClientSingleton.#instance = new PrismaClient();
    }
    return PrismaClientSingleton.#instance;
  }

  static async disconnect() {
    if (PrismaClientSingleton.#instance) {
      await PrismaClientSingleton.#instance.$disconnect();
      PrismaClientSingleton.#instance = null;
    }
  }
}

module.exports = PrismaClientSingleton;
