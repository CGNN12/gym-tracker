import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// The source icon is already a full-bleed black square with the artwork inside the
// maskable safe zone, so no extra padding is added. The generator's default padding
// color is white, which left white rings around the Android/Apple icons.
const fullBleed = { padding: 0, resizeOptions: { background: '#000000' } }

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, ...fullBleed },
    maskable: { ...minimal2023Preset.maskable, ...fullBleed },
    apple: { ...minimal2023Preset.apple, ...fullBleed },
  },
  images: ['public/favicon.svg'],
})
