// Test-only Node filesystem surface for writing reproducible analysis artifacts.
// Keep the browser TypeScript project independent of Node runtime dependencies.
declare module 'node:fs' {
  const fs: {
    mkdirSync(path: string, options: { recursive: true }): string | undefined;
    writeFileSync(path: string, data: string): void;
  };
  export default fs;
}
