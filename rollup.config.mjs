import typescript from '@rollup/plugin-typescript';
import { nodeResolve } from '@rollup/plugin-node-resolve';

const plugins = [
  nodeResolve(),
  typescript({ tsconfig: './tsconfig.json', declaration: false }),
];

export default [
  // IIFE bundle — for <script src="..."> usage; auto-registers the element
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/wysiwyg-markdown.js',
      format: 'iife',
      name: 'MarkdownEditor',
      sourcemap: true,
    },
    plugins,
  },
  // ESM bundle — for npm/bundler consumers
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/wysiwyg-markdown.esm.js',
      format: 'esm',
      sourcemap: true,
    },
    plugins: [
      nodeResolve(),
      typescript({ tsconfig: './tsconfig.json', declaration: true, declarationDir: 'dist' }),
    ],
  },
];
