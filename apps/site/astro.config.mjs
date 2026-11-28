// @ts-check
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  vite: { plugins: [tailwindcss()] },
  // Pages are built ahead of time unless they say otherwise; the home page renders on each visit
  // (`prerender = false`) so edits show straight away. Vercel's image service resizes pictures for those visits.
  adapter: vercel({ imageService: true }),
  // Posters, headshots and photos live in Supabase storage. Allowing its public files lets them be resized, so the
  // page doesn't download every full-size picture.
  image: {
    remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
});
