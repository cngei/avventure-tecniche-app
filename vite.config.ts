import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-node';
export default defineConfig({
  plugins: [sveltekit({ adapter: adapter(), version: { pollInterval: 5 * 60_000 } })],
  // Senza, «max-width: 720px» diventa «width<=720px»: gli iPhone fermi a iOS 15 o ai primi 16 non lo
  // capiscono e sul telefono vedono la pagina del computer.
  build: { cssTarget: ['safari15', 'chrome107', 'edge107', 'firefox104'] },
});
