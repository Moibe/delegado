<!-- Inicio de /admin. Las funciones se irán agregando aquí o como subrutas (/admin/<función>),
     que heredan la cabecera y el panel de +layout.svelte. -->
<div class="vacio">
	<svg
		viewBox="0 0 24 24"
		width="40"
		height="40"
		aria-hidden="true"
		fill="none"
		stroke="currentColor"
		stroke-width="1.75"
		stroke-linecap="round"
		stroke-linejoin="round"
	>
		<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />
	</svg>
	<p class="titulo">Aún no hay funciones</p>
	<p>Las herramientas de administración irán apareciendo aquí conforme las definamos.</p>
</div>

<style>
	.vacio {
		flex: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.5rem;
		padding: 2rem 0;
		text-align: center;
		color: rgba(255, 255, 255, 0.7);
	}

	svg {
		margin-bottom: 0.5rem;
		color: rgba(255, 255, 255, 0.55);
	}

	p {
		margin: 0;
		max-width: 26rem;
		line-height: 1.5;
	}

	.titulo {
		font-size: 1.1rem;
		font-weight: 600;
		color: #fff;
	}
</style>
