import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import { defineConfig } from '@lynx-js/rspeedy';
export default defineConfig({
  source: { entry: { main: './repro/same-element-leak.tsx' } },
  plugins: [pluginReactLynx()],
  output: { distPath: { root: 'dist-repro' }, filename: { bundle: '[name].lynx.bundle' } },
});
