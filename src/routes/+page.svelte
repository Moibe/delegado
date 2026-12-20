<script lang="ts">
	import { tick } from 'svelte';
	import { agruparFuentes, formatear } from '#lib/respuesta.ts';
	import { HISTORIAL_RESPUESTA_MAX, HISTORIAL_TURNOS, type EventoRespuesta, type Fuente, type TurnoPrevio } from '#lib/tipos.ts';

	// Una pregunta con su respuesta. buscando: ya se mandó y no llega texto. escribiendo: llega
	// la respuesta. listo: terminó (bien, con error o detenida).
	type Turno = {
		id: number;
		pregunta: string;
		texto: string;
		fuentes: Fuente[];
		aviso: string | null;
		error: string | null;
		fase: 'buscando' | 'escribiendo' | 'listo';
	};

	let pregunta = $state('');
	let campo: HTMLTextAreaElement;
	let turnos = $state<Turno[]>([]);
	let control: AbortController | null = null;
	let siguienteId = 0;

	const vacia = $derived(pregunta.trim() === '');
	const actual = $derived(turnos.at(-1));
	const contestando = $derived(!!actual && actual.fase !== 'listo');
	const conversando = $derived(turnos.length > 0);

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

	/** Un error con un mensaje pensado para quien pregunta (los demás se ven como "se cortó"). */
	class Falla extends Error {}

	function aplicar(turno: Turno, evento: EventoRespuesta) {
		if (evento.tipo === 'fuentes') turno.fuentes = evento.fuentes;
		else if (evento.tipo === 'texto') {
			turno.fase = 'escribiendo';
			turno.texto += evento.texto;
		} else if (evento.tipo === 'aviso') turno.aviso = evento.mensaje;
		else if (evento.tipo === 'error') throw new Falla(evento.mensaje);
		else if (evento.tipo === 'fin') turno.fase = 'listo';
	}

	async function preguntar(e: SubmitEvent) {
		e.preventDefault();
		const nueva = pregunta.trim();
		if (!nueva || contestando) return;

		// Los turnos anteriores, para entender las preguntas de seguimiento ("¿y si tengo 25
		// años?"). Solo los que sí tienen respuesta: uno fallido no le aporta contexto al modelo.
		const historial: TurnoPrevio[] = turnos
			.filter((t) => t.texto && !t.error)
			.slice(-HISTORIAL_TURNOS)
			.map((t) => ({ pregunta: t.pregunta, respuesta: t.texto.slice(0, HISTORIAL_RESPUESTA_MAX) }));

		turnos.push({ id: siguienteId++, pregunta: nueva, texto: '', fuentes: [], aviso: null, error: null, fase: 'buscando' });
		const turno = turnos[turnos.length - 1]; // el de la lista (reactivo), no el objeto literal
		const mio = new AbortController();
		control = mio;
		pregunta = '';
		// En el celular se cierra el teclado, que si no tapa la respuesta.
		if (matchMedia('(pointer: coarse)').matches) campo.blur();

		// La pregunta nueva sube hasta arriba, como en ChatGPT, y la respuesta se escribe debajo.
		await tick();
		if (turnos.length === 1) window.scrollTo({ top: 0 });
		else document.getElementById(`turno-${turno.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

		try {
			const r = await fetch('/preguntar', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ pregunta: nueva, historial }),
				signal: mio.signal
			});
			if (!r.ok || !r.body) {
				const cuerpo = await r.json().catch(() => null);
				throw new Falla(cuerpo?.mensaje ?? 'No pude contestar en este momento. Intenta de nuevo.');
			}
			// Una línea JSON por evento; un pedazo de red puede traer media línea.
			const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
			let pendiente = '';
			for (;;) {
				const { value, done } = await lector.read();
				if (done) break;
				pendiente += value;
				const lineas = pendiente.split('\n');
				pendiente = lineas.pop() ?? '';
				for (const linea of lineas) if (linea.trim()) aplicar(turno, JSON.parse(linea));
			}
			if (pendiente.trim()) aplicar(turno, JSON.parse(pendiente));
			if (turno.fase !== 'listo') throw new Error('El stream terminó sin "fin".');
		} catch (err) {
			if (mio.signal.aborted) return; // lo detuvo quien pregunta: detener() ya acomodó todo
			turno.error = err instanceof Falla ? err.message : 'Se cortó la conexión. Intenta de nuevo.';
			turno.fase = 'listo';
		} finally {
			if (control === mio) control = null;
		}
	}

	function detener() {
		const turno = actual;
		control?.abort();
		control = null;
		if (!turno) return;
		if (turno.texto) {
			turno.fase = 'listo';
			turno.aviso = 'Detuviste la respuesta.';
		} else {
			// Aún no había respuesta: la pregunta regresa al campo, como si no se hubiera enviado.
			turnos.pop();
			pregunta = turno.pregunta;
			campo.focus();
		}
	}

	function nuevaConversacion() {
		control?.abort();
		control = null;
		turnos = [];
		pregunta = '';
		window.scrollTo({ top: 0 });
		campo.focus();
	}
</script>

<!-- Título propio: al volver de /admin, Svelte no restaura el título anterior. -->
<svelte:head>
	<title>Delegado</title>
</svelte:head>

<main class="lienzo" class:conversando>
	<h1 class="oculto">Delegado</h1>

	{#if conversando}
		<button type="button" class="nueva" onclick={nuevaConversacion} title="Nueva conversación" aria-label="Nueva conversación">
			<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M12 20h9" />
				<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
			</svg>
			<span>Nueva conversación</span>
		</button>

		<div class="hilo">
			{#each turnos as turno, i (turno.id)}
				<article id="turno-{turno.id}" class="turno" class:ultimo={i === turnos.length - 1} aria-busy={turno.fase !== 'listo'}>
					<h2 class="hecha">{turno.pregunta}</h2>

					{#if turno.fase === 'buscando'}
						<p class="buscando" role="status">Buscando en los documentos…</p>
					{/if}

					{#if turno.texto}
						<div class="respuesta" class:escribiendo={turno.fase === 'escribiendo'}>{@html formatear(turno.texto)}</div>
					{/if}

					{#if turno.aviso}
						<p class="nota">{turno.aviso}</p>
					{/if}
					{#if turno.error}
						<p class="falla" role="alert">{turno.error}</p>
					{/if}

					{#if turno.fase === 'listo' && turno.texto}
						{@const grupos = agruparFuentes(turno.fuentes)}
						{#if grupos.length}
							<div class="fuentes">
								<span class="etiqueta">Fuentes</span>
								<ul>
									{#each grupos as grupo (grupo.documento)}
										<!-- El separador va como expresión: Svelte quita el espacio suelto al inicio de una etiqueta. -->
										<li>{grupo.documento}{#if grupo.paginas}<span class="paginas">{` · ${grupo.paginas}`}</span>{/if}</li>
									{/each}
								</ul>
							</div>
						{/if}
					{/if}
				</article>
			{/each}
		</div>
	{/if}

	<div class="pie">
		<form class="campo" onsubmit={preguntar}>
			<textarea
				bind:this={campo}
				bind:value={pregunta}
				onkeydown={alTeclear}
				rows="1"
				maxlength="2000"
				placeholder={conversando ? 'Haz otra pregunta' : 'Pregunta lo que quieras'}
				aria-label="Tu pregunta"
			></textarea>
			{#if contestando}
				<button type="button" class="enviar" onclick={detener} aria-label="Detener la respuesta">
					<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
						<rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" />
					</svg>
				</button>
			{:else}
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
			{/if}
		</form>
		{#if conversando}
			<p class="advertencia">Las respuestas salen de los documentos y pueden tener errores: confirma lo importante en la fuente.</p>
		{/if}
	</div>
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

	/* Con una conversación en pantalla, el contenido corre desde arriba y el campo se queda fijo abajo. */
	.lienzo.conversando {
		display: block;
		/* El place-items del modo inicio también aplica en bloques (Chrome reciente): sin quitarlo,
		   la columna se encoge al ancho de su texto en vez de medir 48rem. */
		place-items: normal;
		padding: 3.5rem 1.5rem 11rem;
	}

	.oculto {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.nueva {
		position: fixed;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.5rem 0.9rem;
		border: 1px solid rgba(255, 255, 255, 0.28);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.12);
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
		color: #fff;
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s;
	}

	.nueva:hover {
		background: rgba(255, 255, 255, 0.2);
		border-color: rgba(255, 255, 255, 0.45);
	}

	.nueva:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	/* En el celular, solo el ícono. */
	@media (max-width: 640px) {
		.nueva {
			padding: 0.55rem;
		}

		.nueva span {
			display: none;
		}
	}

	.pie {
		box-sizing: border-box;
		width: 100%;
		max-width: 48rem;
	}

	.conversando .pie {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		max-width: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		padding: 1.75rem 1.5rem 0.75rem;
		/* El texto que pasa por detrás se ve esmerilado, y el borde de arriba se desvanece. */
		-webkit-backdrop-filter: blur(14px);
		backdrop-filter: blur(14px);
		-webkit-mask-image: linear-gradient(to bottom, transparent, #000 1.75rem);
		mask-image: linear-gradient(to bottom, transparent, #000 1.75rem);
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

	.advertencia {
		margin: 0;
		max-width: 48rem;
		text-align: center;
		font-size: 0.75rem;
		color: rgba(255, 255, 255, 0.55);
	}

	/* ── La conversación ── */

	.hilo {
		max-width: 48rem;
		margin: 0 auto;
	}

	.turno {
		/* Al subir una pregunta nueva hasta arriba, que no quede pegada al borde. */
		scroll-margin-top: 1.5rem;
	}

	.turno + .turno {
		margin-top: 2.25rem;
		padding-top: 2.25rem;
		border-top: 1px solid rgba(255, 255, 255, 0.14);
	}

	/* La última pregunta debe poder subir hasta arriba aunque su respuesta sea corta (como en
	   ChatGPT): le falta altura si no ocupa casi toda la pantalla. 12.5rem = el relleno de abajo
	   del lienzo más el margen de arriba. */
	.turno.ultimo:not(:first-child) {
		min-height: calc(100vh - 12.5rem);
		min-height: calc(100dvh - 12.5rem);
	}

	.hecha {
		margin: 0 0 1.25rem;
		font-size: 1.5rem;
		font-weight: 650;
		line-height: 1.3;
		color: #fff;
		/* La pregunta puede traer saltos de línea (Shift+Enter) o palabras larguísimas. */
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.buscando {
		margin: 0;
		color: rgba(255, 255, 255, 0.7);
		animation: latido 1.6s ease-in-out infinite;
	}

	@keyframes latido {
		50% {
			opacity: 0.45;
		}
	}

	.respuesta {
		font-size: 1.0625rem;
		line-height: 1.7;
		overflow-wrap: break-word;
	}

	.respuesta :global(p) {
		margin: 0 0 0.9em;
	}

	.respuesta :global(ul),
	.respuesta :global(ol) {
		margin: 0 0 0.9em;
		padding-left: 1.4em;
	}

	.respuesta :global(li) {
		margin: 0.3em 0;
	}

	.respuesta :global(li::marker) {
		color: rgba(255, 255, 255, 0.6);
	}

	.respuesta :global(strong) {
		color: #fff;
		font-weight: 700;
	}

	.respuesta > :global(:last-child) {
		margin-bottom: 0;
	}

	/* Cursor al final mientras se escribe: tras el último párrafo o el último punto de la lista. */
	.respuesta.escribiendo > :global(p:last-child::after),
	.respuesta.escribiendo > :global(:is(ul, ol):last-child > li:last-child::after) {
		content: '';
		display: inline-block;
		width: 0.5em;
		height: 1.05em;
		margin-left: 0.15em;
		vertical-align: -0.15em;
		border-radius: 2px;
		background: rgba(255, 255, 255, 0.8);
		animation: latido 1s steps(2, start) infinite;
	}

	.nota {
		margin: 1rem 0 0;
		font-size: 0.9rem;
		font-style: italic;
		color: rgba(255, 255, 255, 0.65);
	}

	.falla {
		margin: 1rem 0 0;
		padding: 0.75rem 1rem;
		border: 1px solid rgba(248, 113, 113, 0.4);
		border-radius: 0.85rem;
		background: rgba(239, 68, 68, 0.16);
		color: #fee2e2;
	}

	.fuentes {
		margin-top: 1.75rem;
		padding-top: 1rem;
		border-top: 1px solid rgba(255, 255, 255, 0.18);
		font-size: 0.85rem;
		color: rgba(255, 255, 255, 0.75);
	}

	.etiqueta {
		display: block;
		margin-bottom: 0.4rem;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: rgba(255, 255, 255, 0.55);
	}

	.fuentes ul {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.paginas {
		color: rgba(255, 255, 255, 0.55);
	}
</style>
