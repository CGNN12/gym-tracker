# Gym Tracker

Personal, offline-first bodybuilding workout tracker. Installable PWA, built for Android.

## Stack

- React 19 + TypeScript + Vite
- [HeroUI v3](https://heroui.com) (Tailwind CSS v4) for UI
- [Motion](https://motion.dev) for animation. Shared springs and variants live in `src/lib/motion.ts`
- `vite-plugin-pwa` for the service worker and manifest
- Cloudflare Workers (static assets) for hosting

## Requirements

Node.js 22 (pinned in `.nvmrc`, which CI uses too).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |
| `npm run generate-pwa-assets` | Regenerate PWA icons from `public/favicon.svg` |
| `npm run deploy` | Build and deploy to Cloudflare Workers (`wrangler login` first) |
