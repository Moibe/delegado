<script lang="ts">
	import '#lib/admin.css';
	import SesionVencida from '#lib/SesionVencida.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Administración · Delegado</title>
	<!-- Que los buscadores no la indexen. Esto no la protege: eso lo hace el candado de
	     hooks.server.ts. -->
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="admin">
	<header class="cabecera">
		<div>
			<p class="marca">Delegado</p>
			<h1><a href="/admin">Administración</a></h1>
		</div>
		<nav class="acciones">
			<a href="/" class="boton">Ir al sitio</a>
			<form method="POST" action="/admin/salir">
				<button type="submit" class="boton">Salir</button>
			</form>
		</nav>
	</header>

	<!-- Cada página de /admin se pinta dentro de este panel. -->
	<main class="panel">
		{@render children()}
	</main>

	<!-- Dentro de .admin para que le apliquen los estilos del panel (admin.css). -->
	<SesionVencida />
</div>

<style>
	.admin {
		box-sizing: border-box;
		min-height: 100vh;
		min-height: 100dvh;
		max-width: 64rem;
		margin: 0 auto;
		padding: 2.5rem 1.5rem 2rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.cabecera {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
	}

	.marca {
		margin: 0 0 0.25rem;
		font-size: 0.8rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: rgba(255, 255, 255, 0.65);
	}

	h1 {
		margin: 0;
		font-size: 1.75rem;
		font-weight: 700;
		color: #fff;
		text-shadow: 0 0 10px rgba(255, 255, 255, 0.2);
	}

	h1 a {
		color: inherit;
		text-decoration: none;
	}

	h1 a:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 4px;
		border-radius: 0.25rem;
	}

	.acciones {
		flex: none;
		display: flex;
		gap: 0.5rem;
	}

	.acciones form {
		display: contents;
	}

	.boton {
		padding: 0.5rem 0.95rem;
		border: 1px solid rgba(255, 255, 255, 0.28);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.08);
		color: rgba(255, 255, 255, 0.9);
		font: inherit;
		font-size: 0.9rem;
		line-height: normal;
		text-decoration: none;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s;
	}

	.boton:hover {
		background: rgba(255, 255, 255, 0.16);
		border-color: rgba(255, 255, 255, 0.45);
	}

	.boton:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	/* Mismo vidrio que el campo de pregunta de la página principal. */
	.panel {
		flex: 1;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		padding: 2rem;
		border: 1px solid rgba(255, 255, 255, 0.22);
		border-radius: 1rem;
		background: rgba(255, 255, 255, 0.1);
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
		box-shadow: 0 12px 40px rgba(10, 20, 60, 0.35);
	}

	@media (max-width: 640px) {
		.admin {
			padding: 1.5rem 1rem 1rem;
		}

		h1 {
			font-size: 1.5rem;
		}

		.panel {
			padding: 1.5rem;
		}
	}
</style>
