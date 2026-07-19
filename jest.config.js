const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

const customJestConfig = {
  projects: [
    {
      displayName: 'domain',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/src/domain/**/__tests__/**/*.test.ts',
        '<rootDir>/src/stores/**/__tests__/**/*.test.ts',
        '<rootDir>/src/persistence/**/__tests__/**/*.test.ts',
      ],
      preset: 'ts-jest',
      setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
    },
    {
      displayName: 'ui',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/src/ui/**/__tests__/**/*.test.ts',
        '<rootDir>/src/ui/**/__tests__/**/*.test.tsx',
        '<rootDir>/src/app/**/__tests__/**/*.test.tsx',
      ],
      preset: 'ts-jest',
      globals: {
        'ts-jest': {
          tsconfig: {
            jsx: 'react',
          },
        },
      },
      setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
      moduleNameMapper: {
        '\\.module\\.css$': 'identity-obj-proxy',
        '^@/(.*)$': '<rootDir>/src/$1',
      },
    },
  ],
  moduleNameMapper: {
    '\.module\.css$': 'identity-obj-proxy',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.tsx',
  ],
}

module.exports = createJestConfig(customJestConfig)
