// Dev-only: lets Node run the engine's TypeScript sources directly (`node --import` this file).
// Node strips the types itself; this hook only maps the `./x.js` specifiers the sources use
// (NodeNext style) to the `./x.ts` files that exist on disk.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && specifier.endsWith('.js')) {
        return nextResolve(`${specifier.slice(0, -'.js'.length)}.ts`, context);
      }
      throw error;
    }
  },
});
