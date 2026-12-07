/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  setupFiles: ['dotenv/config'],
  globalSetup: '<rootDir>/src/__tests__/support/global-setup.ts',
  testMatch: ['**/__tests__/**/*.test.ts'],
  testTimeout: 20000,
};
