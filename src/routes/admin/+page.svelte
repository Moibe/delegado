<!-- Inicio de /admin: una tarjeta por función. Las nuevas se agregan aquí como subrutas
     (/admin/<función>), que heredan la cabecera y el panel de +layout.svelte. -->
<script lang="ts">
	import { plural } from '#lib/formato.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#if data.error}
	<p class="error">No se pudo consultar el RAG: {data.error}</p>
{/if}

<div class="tarjetas">
	<a class="tarjeta" href="/admin/bases">
		<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="12" cy="5" rx="9" ry="3" />
			<path d="M3 5v14a9 3 0 0 0 18 0V5" />
			<path d="M3 12a9 3 0 0 0 18 0" />
		</svg>
		<span class="titulo">Bases de conocimiento</span>
		<span class="descripcion">Los documentos de los que delegado saca sus respuestas: súbelos, revísalos y prueba qué encuentra.</span>
		{#if data.bases !== null}
			<span class="cifras">{plural(data.bases, 'base')} · {plural(data.documentos ?? 0, 'documento')}</span>
		{/if}
	</a>

	<a class="tarjeta" href="/admin/historial">
		<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
			<path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
			<path d="M3 3v5h5" />
			<path d="M12 7v5l3 2" />
		</svg>
		<span class="titulo">Historial de documentos</span>
		<span class="descripcion">Todo lo que se ha subido, incluso lo que ya se quitó o era de una base borrada.</span>
	</a>
</div>

<style>
	.tarjetas {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: 1rem;
		margin-top: 0.25rem;
	}

	.error {
		margin-bottom: 1rem !important;
	}

	.tarjeta {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 1.25rem;
		border: 1px solid rgba(255, 255, 255, 0.2);
		border-radius: 0.9rem;
		background: rgba(255, 255, 255, 0.07);
		color: rgba(255, 255, 255, 0.92);
		text-decoration: none;
		transition:
			background 0.15s,
			border-color 0.15s,
			transform 0.15s;
	}

	.tarjeta:hover {
		background: rgba(255, 255, 255, 0.13);
		border-color: rgba(255, 255, 255, 0.4);
		transform: translateY(-1px);
	}

	.tarjeta:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	svg {
		color: rgba(255, 255, 255, 0.8);
	}

	.titulo {
		font-size: 1.05rem;
		font-weight: 700;
		color: #fff;
	}

	.descripcion {
		font-size: 0.9rem;
		line-height: 1.45;
		color: rgba(255, 255, 255, 0.7);
	}

	.cifras {
		margin-top: auto;
		padding-top: 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: rgba(255, 255, 255, 0.85);
	}
</style>
