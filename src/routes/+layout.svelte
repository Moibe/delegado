<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(html, body) {
		margin: 0;
		padding: 0;
		height: 100%;
	}

	/* Gradiente azul rey. `fixed` para que no se corte ni se repita si el contenido scrollea. */
	:global(body) {
		min-height: 100vh;
		background: linear-gradient(135deg, #4169e1 0%, #1e3a8a 100%);
		background-attachment: fixed;
		color: rgba(255, 255, 255, 0.95);
		font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
	}
</style>
