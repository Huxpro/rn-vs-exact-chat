import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import { defineConfig } from '@lynx-js/rspeedy';

export default defineConfig({
  source: { entry: { main: './src/index.tsx' } },
  plugins: [pluginReactLynx()],
  output: {
    // the hosts read dist/main.lynx.bundle; images come from the native app bundle, not from the build
    filename: { bundle: '[name].lynx.bundle' },
  },
});
