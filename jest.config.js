/*
 * Configuracion de Jest para pruebas
 * - Las pruebas viven en tests/ y no necesitan base de datos ni internet
 * - moduleNameMapper quita la extension .js de los imports, el codigo usa "./archivo.js" por NodeNext.
 * - La verificacion de tipos la hace "npm run typecheck", aqui solo se ejecutan las pruebas.
 */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  setupFiles: ["<rootDir>/tests/setup.ts"],
  transform: {
    "^.+\\.ts$": "@swc/jest",
  },
  moduleNameMapper: { "^(\\.{1,2}/.*)\\.js$": "$1" },
  collectCoverageFrom: ["src/utils/**/*.ts", "src/validators/**/*.ts", "src/config/env.ts", "src/config/files.ts"],
};
