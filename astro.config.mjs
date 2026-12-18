// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  devToolbar: { enabled: false },
  // Links opt in with data-astro-prefetch, so About opens without a network wait on phones.
  prefetch: true,
  site: 'https://basantajose.com',
  integrations: [react(), mdx()],
  vite: {
    plugins: [tailwindcss()],
  },
});
