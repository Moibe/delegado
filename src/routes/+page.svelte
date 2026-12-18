<script lang="ts">
	let pregunta = $state('');
	let campo: HTMLTextAreaElement;

	const vacia = $derived(pregunta.trim() === '');

	// Al abrir la página el cursor ya está en el campo, como en ChatGPT, Claude o Gemini.
	$effect(() => {
		campo.focus();
	});

	// El campo crece con el texto hasta el max-height del CSS (de ahí en adelante scrollea) y se
	// encoge al borrar. Depende de `pregunta` y no de un oninput para que también se ajuste cuando
	// el texto cambie desde código (p. ej. al vaciarlo después de enviar).
	$effect(() => {
		void pregunta;
		campo.style.height = 'auto';
		campo.style.height = `${campo.scrollHeight}px`;
	});

	// Enter envía y Shift+Enter hace salto de línea. `isComposing` evita enviar a media
	// composición de un IME.
	function alTeclear(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			campo.form?.requestSubmit();
		}
	}

	function preguntar(e: SubmitEvent) {
		e.preventDefault();
		if (vacia) return;
		// Pendiente: mandar `pregunta` a delegado-api (el RAG) y mostrar la respuesta.
	}
</script>

<!-- Título propio: al volver de /admin, Svelte no restaura el título anterior. -->
<svelte:head>
	<title>Delegado</title>
</svelte:head>

<main class="lienzo">
	<form class="campo" onsubmit={preguntar}>
		<textarea
			bind:this={campo}
			bind:value={pregunta}
			onkeydown={alTeclear}
			rows="1"
			placeholder="Pregunta lo que quieras"
			aria-label="Tu pregunta"
		></textarea>
		<button type="submit" class="enviar" disabled={vacia} aria-label="Enviar pregunta">
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path
					d="M12 19V5M5 12l7-7 7 7"
					fill="none"
					stroke="currentColor"
					stroke-width="2.25"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</button>
	</form>
</main>

<style>
	.lienzo {
		box-sizing: border-box;
		min-height: 100vh;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		/* Más relleno abajo que arriba: el campo queda un poco arriba del centro, donde lo ponen
		   ChatGPT, Claude y Gemini. */
		padding: 1.5rem 1.5rem 12vh;
	}

	.campo {
		box-sizing: border-box;
		width: 100%;
		max-width: 48rem;
		display: flex;
		align-items: flex-end;
		gap: 0.5rem;
		padding: 0.625rem 0.625rem 0.625rem 1.375rem;
		border-radius: 1.75rem;
		background: rgba(255, 255, 255, 0.12);
		border: 1px solid rgba(255, 255, 255, 0.28);
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
		box-shadow: 0 12px 40px rgba(10, 20, 60, 0.35);
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}

	.campo:focus-within {
		border-color: rgba(255, 255, 255, 0.55);
		box-shadow:
			0 12px 40px rgba(10, 20, 60, 0.35),
			0 0 0 4px rgba(255, 255, 255, 0.12);
	}

	textarea {
		flex: 1;
		min-width: 0;
		/* border-box: así `height = scrollHeight` (que incluye el padding) mide exacto. */
		box-sizing: border-box;
		max-height: 12.5rem;
		padding: 0.5rem 0;
		border: 0;
		outline: none;
		resize: none;
		overflow-y: auto;
		background: transparent;
		color: inherit;
		font: inherit;
		/* 16px: con menos, Safari en iPhone hace zoom al enfocar. */
		font-size: 1rem;
		line-height: 1.5;
		scrollbar-width: thin;
		scrollbar-color: rgba(255, 255, 255, 0.35) transparent;
	}

	textarea::placeholder {
		color: rgba(255, 255, 255, 0.6);
	}

	.enviar {
		flex: none;
		width: 2.5rem;
		height: 2.5rem;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: #fff;
		color: #1e3a8a;
		cursor: pointer;
		transition:
			background 0.15s,
			color 0.15s;
	}

	.enviar:hover:not(:disabled) {
		background: #e3e9ff;
	}

	.enviar:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	.enviar:disabled {
		background: rgba(255, 255, 255, 0.18);
		color: rgba(255, 255, 255, 0.55);
		cursor: default;
	}
</style>
