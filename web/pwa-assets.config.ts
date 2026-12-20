import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const full = { padding: 0, resizeOptions: { background: '#B8532E' } };

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, ...full },
    apple: { ...minimal2023Preset.apple, ...full },
  },
  images: ['public/icon.svg'],
});
