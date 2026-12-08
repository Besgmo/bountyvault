// Lets `node --test` load the app's own sources: imports written without ".ts" (Vite's
// way), and `import.meta.env`, which only Vite defines.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier) && context.parentURL?.includes('/src/')) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const result = next(url, context);
    if (url.includes('/web/src/') && url.endsWith('.ts')) {
      return { ...result, source: String(result.source).replaceAll('import.meta.env', '(globalThis.__env ?? {})') };
    }
    return result;
  },
});
