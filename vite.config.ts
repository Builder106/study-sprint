import { createLogger, defineConfig } from 'vite';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

// import.meta.dirname is ES2024 and works in both Deno and Node 20+.
const root = import.meta.dirname ?? new URL('.', import.meta.url).pathname;

function createStrictLogger() {
  const logger = createLogger();
  const warn = logger.warn.bind(logger);
  logger.warn = (message, options) => {
    warn(message, options);
    if (message.includes('INEFFECTIVE_CHUNK_OPTIMIZATION')) return;
    throw new Error(`Vite warning treated as an error: ${message}`);
  };
  logger.warnOnce = logger.warn;
  return logger;
}

export default defineConfig(() => ({
  customLogger: createStrictLogger(),
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the frontend directory
      '@': path.resolve(root, './frontend'),
    },
  },

  // Static assets live under frontend/public, not the Vite default of ./public.
  // Without this override the favicon at /logo.svg would 404.
  publicDir: path.resolve(root, './frontend/public'),

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
  build: {
    chunkSizeWarningLimit: 500,
    rolldownOptions: {
      output: {
        // The capped vendor chunks import each other in a cycle. Without this
        // a chunk can run before its dependency and the page renders blank.
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [{
            name: 'three',
            test: /(?:^|[\\/])three(?:@[^\\/]+)?[\\/]/,
            minSize: 100 * 1024,
            maxSize: 400 * 1024,
            priority: 10,
          }, {
            name: 'vendor',
            test: /[\\/]node_modules[\\/]/,
            minSize: 100 * 1024,
            maxSize: 400 * 1024,
            priority: 1,
          }],
        },
      },
    },
  },
}));
