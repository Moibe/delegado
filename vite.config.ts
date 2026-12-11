import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-node: en el droplet corre `node build/index.js` bajo pm2 (PORT=2027).
			adapter: adapter()
		})
	],
	// `strictPort` para que el proyecto siempre viva en 2027: sin eso Vite se corre
	// al siguiente puerto libre cuando 2027 está ocupado y acabas mirando otra app
	// en esa pestaña.
	server: { port: 2027, strictPort: true },
	preview: { port: 2027, strictPort: true }
});
