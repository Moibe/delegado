<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onDestroy, onMount } from 'svelte';
	import Modal from '#lib/Modal.svelte';
	import { bytes, fecha, plural } from '#lib/formato.ts';
	import { sesionVencida, sesionViva, vencioEn } from '#lib/sesion.svelte.ts';
	import type { Documento, EstadoTrabajo } from '#lib/tipos.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const base = $derived(data.base);
	const puedeIntegrar = $derived(data.estado.openai);
	const urlDocumento = (nombre: string) => `/admin/bases/${base.id}/documentos/${encodeURIComponent(nombre)}`;

	// ── Cola de subida ────────────────────────────────────────────────────────
	// Cada archivo pasa por: subiendo (al servidor) → en_cola / procesando (ingesta en el
	// API: lectura, OCR, embeddings) → listo / duplicado / error.

	type Elemento = {
		clave: string;
		nombre: string;
		tamano: number | null;
		estado: 'esperando' | 'subiendo' | EstadoTrabajo;
		mensaje: string;
		progreso: number | null;
		trabajo: string | null;
	};

	let cola = $state<Elemento[]>([]);
	let encima = $state(false);
	const porSubir: { clave: string; archivo: File }[] = [];
	let subiendo = false;
	let temporizador: ReturnType<typeof setTimeout> | undefined;
	let destruido = false;

	const activo = (e: Elemento) => ['esperando', 'subiendo', 'en_cola', 'procesando'].includes(e.estado);
	const hayTerminados = $derived(cola.some((e) => !activo(e)));

	function actualizar(clave: string, cambios: Partial<Elemento>) {
		const elemento = cola.find((e) => e.clave === clave);
		if (elemento) Object.assign(elemento, cambios);
	}

	function agregarArchivos(archivos: FileList | null | undefined) {
		if (!archivos) return;
		for (const archivo of archivos) {
			const punto = archivo.name.lastIndexOf('.');
			const extension = punto > 0 ? archivo.name.slice(punto).toLowerCase() : '';
			const elemento: Elemento = {
				clave: crypto.randomUUID(),
				nombre: archivo.name,
				tamano: archivo.size,
				estado: 'esperando',
				mensaje: 'Esperando turno para subir',
				progreso: null,
				trabajo: null
			};
			if (!data.estado.extensiones.includes(extension)) {
				elemento.estado = 'error';
				elemento.mensaje = `Formato no soportado (${extension || 'sin extensión'}). Se aceptan: ${data.estado.extensiones.join(', ')}.`;
			} else if (archivo.size > data.estado.tamano_max_bytes) {
				elemento.estado = 'error';
				elemento.mensaje = `Pasa del máximo de ${bytes(data.estado.tamano_max_bytes)}.`;
			} else {
				porSubir.push({ clave: elemento.clave, archivo });
			}
			cola.push(elemento);
		}
		void subirPendientes();
	}

	// De uno en uno: el API los procesa en fila de todos modos, y así el primero empieza a
	// procesarse mientras los demás todavía suben.
	async function subirPendientes() {
		if (subiendo) return;
		subiendo = true;
		while (porSubir.length > 0 && !destruido) {
			const { clave, archivo } = porSubir[0];
			// Antes de cada archivo, que la sesión siga viva: si venció, nginx recibiría el archivo
			// completo (la barra llegaría a 100%) y apenas entonces el candado lo rechazaría.
			const resultado = (await sesionViva()) ? await subirUno(clave, archivo) : 'sesion';
			if (resultado === 'sesion') {
				// La fila se queda en pausa y sigue sola al volver a entrar desde el modal.
				for (const p of porSubir) actualizar(p.clave, { estado: 'esperando', mensaje: 'Se subirá cuando vuelvas a entrar', progreso: null });
				sesionVencida(() => void subirPendientes());
				break;
			}
			porSubir.shift();
		}
		subiendo = false;
	}

	// XMLHttpRequest y no fetch: fetch no informa cuánto lleva subido. Contesta 'sesion' si el
	// candado lo rechazó (la sesión venció mientras subía): entonces el archivo sigue en la fila.
	function subirUno(clave: string, archivo: File): Promise<'terminado' | 'sesion'> {
		return new Promise((resolver) => {
			const datos = new FormData();
			datos.append('archivo', archivo);
			datos.append('nombre', archivo.name);

			const xhr = new XMLHttpRequest();
			xhr.open('POST', `/admin/bases/${base.id}/subir`);
			xhr.upload.onprogress = (e) => {
				if (!e.lengthComputable) return;
				const progreso = e.loaded / e.total;
				actualizar(clave, { progreso, mensaje: `Subiendo… ${Math.round(progreso * 100)}%` });
			};
			xhr.onload = () => {
				if (xhr.status === 401) return resolver('sesion');
				let cuerpo: { id?: string; estado?: EstadoTrabajo; mensaje?: string } | null = null;
				try {
					cuerpo = JSON.parse(xhr.responseText);
				} catch {
					/* nginx contesta HTML en algunos errores */
				}
				if (xhr.status >= 200 && xhr.status < 300 && cuerpo?.id) {
					actualizar(clave, {
						estado: cuerpo.estado ?? 'en_cola',
						mensaje: cuerpo.mensaje ?? 'En cola',
						trabajo: cuerpo.id,
						progreso: null
					});
					vigilar();
				} else {
					const mensaje =
						cuerpo?.mensaje ??
						(xhr.status === 413 ? 'El archivo es demasiado grande para el servidor.' : `Error ${xhr.status} al subir.`);
					actualizar(clave, { estado: 'error', mensaje, progreso: null });
				}
				resolver('terminado');
			};
			xhr.onerror = () => {
				actualizar(clave, { estado: 'error', mensaje: 'Se cortó la conexión al subir.', progreso: null });
				resolver('terminado');
			};
			actualizar(clave, { estado: 'subiendo', mensaje: 'Subiendo… 0%', progreso: 0 });
			xhr.send(datos);
		});
	}

	function vigilar() {
		if (temporizador === undefined && !destruido) temporizador = setTimeout(sondear, 1200);
	}

	async function sondear() {
		temporizador = undefined;
		const pendientes = cola.filter((e) => e.trabajo && (e.estado === 'en_cola' || e.estado === 'procesando'));
		if (pendientes.length === 0) return;

		let entroAlguno = false;
		let vencio = false;
		await Promise.all(
			pendientes.map(async (e) => {
				try {
					const respuesta = await fetch(`/admin/bases/${base.id}/trabajos/${e.trabajo}`);
					if (respuesta.status === 401) {
						vencio = true;
						return;
					}
					const t = await respuesta.json();
					if (!respuesta.ok) {
						actualizar(e.clave, { estado: 'error', mensaje: t.mensaje ?? 'Se perdió el seguimiento de este archivo.' });
						return;
					}
					if (t.estado === 'listo') entroAlguno = true;
					actualizar(e.clave, { estado: t.estado, mensaje: t.mensaje });
				} catch {
					/* red caída: se reintenta en la siguiente vuelta */
				}
			})
		);
		// Sesión vencida: el seguimiento se retoma al volver a entrar. Hasta entonces no se recarga
		// nada (con la sesión vencida, recargar los datos mandaría a la entrada).
		if (vencio) {
			sesionVencida(() => {
				if (entroAlguno) void invalidateAll();
				vigilar();
			});
			return;
		}
		// Un documento nuevo cambia la lista y los totales.
		if (entroAlguno) await invalidateAll();
		vigilar();
	}

	onMount(() => {
		// Si la página se recarga a media ingesta, se retoma el seguimiento.
		for (const t of data.trabajos) {
			if (t.estado === 'en_cola' || t.estado === 'procesando') {
				cola.push({ clave: t.id, nombre: t.documento, tamano: null, estado: t.estado, mensaje: t.mensaje, progreso: null, trabajo: t.id });
			}
		}
		vigilar();
	});

	onDestroy(() => {
		destruido = true;
		clearTimeout(temporizador);
	});

	// ── Formularios ───────────────────────────────────────────────────────────

	let agregandoTexto = $state(false);
	let quitando = $state<Documento | null>(null);
	let ocupado = $state(false);
	let buscando = $state(false);

	// Con la sesión vencida, el modal de la sesión se abre encima y este se queda como estaba
	// (con lo escrito) para mandarlo otra vez al volver a entrar.
	const conModal =
		(cerrar: () => void): SubmitFunction =>
		() => {
			ocupado = true;
			return async ({ result, update }) => {
				if (!vencioEn(result)) await update();
				ocupado = false;
				if (result.type === 'success') cerrar();
			};
		};

	const errorDe = (accion: string) => (form?.accion === accion && 'error' in form ? form.error : null);
	const mensajeDe = (accion: string) => (form?.accion === accion && 'mensaje' in form ? form.mensaje : null);
	const resultados = $derived(form?.accion === 'buscar' && 'resultados' in form ? form.resultados : null);

	const paginas = (r: { pagina: number | null; pagina_fin: number | null }) =>
		r.pagina == null ? null : r.pagina_fin ? `pp. ${r.pagina}–${r.pagina_fin}` : `p. ${r.pagina}`;

	const iconos: Record<Elemento['estado'], string> = {
		esperando: '…',
		subiendo: '↑',
		en_cola: '…',
		procesando: '⟳',
		listo: '✓',
		duplicado: '=',
		error: '!'
	};
</script>

<p class="migas">
	<a href="/admin">Administración</a> / <a href="/admin/bases">Bases de conocimiento</a> / <span>{base.nombre}</span>
</p>

<div class="titulo-seccion">
	<div>
		<h2>{base.nombre} <code>{base.id}</code></h2>
		<p class="detalle">
			{plural(base.documentos, 'documento')} · {plural(base.fragmentos, 'fragmento')} · {base.modelo_embedding} · fragmentos de
			{base.chunk_size.toLocaleString('es-MX')} caracteres
		</p>
	</div>
	<button class="btn" onclick={() => (agregandoTexto = true)} disabled={!puedeIntegrar}>
		<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3M9 20h6M12 4v16" /></svg>
		Agregar texto
	</button>
</div>

<div class="avisos">
	{#if !data.estado.openai}
		<p class="aviso">Falta <code>OPENAI_API_KEY</code> en el .env de delegado-api: sin ella no se pueden integrar documentos ni buscar.</p>
	{/if}
	{#if !data.estado.ocr.disponible}
		<p class="aviso">El servidor no tiene OCR (tesseract con español y poppler): los PDFs escaneados no se podrán leer.</p>
	{/if}
	{#if mensajeDe('texto') || mensajeDe('quitar')}
		<p class={form && 'duplicado' in form && form.duplicado ? 'aviso' : 'exito'}>{mensajeDe('texto') ?? mensajeDe('quitar')}</p>
	{/if}
	{#if errorDe('quitar')}
		<p class="error">{errorDe('quitar')}</p>
	{/if}
</div>

<!-- ── Subir ── -->
<section aria-labelledby="titulo-subir">
	<h3 id="titulo-subir">Subir documentos</h3>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="zona"
		class:encima
		class:apagada={!puedeIntegrar}
		ondragover={(e) => {
			e.preventDefault();
			if (puedeIntegrar) encima = true;
		}}
		ondragleave={() => (encima = false)}
		ondrop={(e) => {
			e.preventDefault();
			encima = false;
			if (puedeIntegrar) agregarArchivos(e.dataTransfer?.files);
		}}
	>
		<input
			id="archivos"
			class="oculto"
			type="file"
			multiple
			accept={data.estado.extensiones.join(',')}
			disabled={!puedeIntegrar}
			onchange={(e) => {
				agregarArchivos(e.currentTarget.files);
				e.currentTarget.value = '';
			}}
		/>
		<label for="archivos">
			<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M6 10l6-6 6 6" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
			<span>Arrastra aquí tus archivos o <u>elígelos</u></span>
			<span class="ayuda">PDF (también escaneados, con OCR), Word, txt o md · hasta {bytes(data.estado.tamano_max_bytes)} cada uno · si ya hay uno con el mismo nombre, se reemplaza</span>
		</label>
	</div>

	{#if cola.length > 0}
		<ul class="cola">
			{#each cola as e (e.clave)}
				<li class="estado-{e.estado}">
					<span class="icono-estado" aria-hidden="true">{iconos[e.estado]}</span>
					<div class="cuerpo">
						<span class="nombre-archivo">{e.nombre}</span>
						<span class="mensaje">{e.mensaje}{e.tamano != null ? ` · ${bytes(e.tamano)}` : ''}</span>
						{#if e.progreso !== null}
							<span class="barra"><span style:width="{Math.round(e.progreso * 100)}%"></span></span>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
		{#if hayTerminados}
			<button class="btn limpiar" onclick={() => (cola = cola.filter(activo))}>Limpiar terminados</button>
		{/if}
	{/if}
</section>

<!-- ── Documentos ── -->
<section aria-labelledby="titulo-documentos">
	<h3 id="titulo-documentos">Documentos</h3>
	{#if data.documentos.length === 0}
		<p class="vacio-lista">Esta base todavía no tiene documentos.</p>
	{:else}
		<div class="tabla-envoltura">
			<table>
				<thead>
					<tr>
						<th>Documento</th>
						<th class="num">Fragmentos</th>
						<th>Páginas</th>
						<th class="num">Tamaño</th>
						<th>Subido</th>
						<th><span class="oculto">Acciones</span></th>
					</tr>
				</thead>
				<tbody>
					{#each data.documentos as d (d.nombre)}
						<tr>
							<td>
								<a href={urlDocumento(d.nombre)} target="_blank" rel="noopener">{d.nombre}</a>
								{#if d.origen === 'texto'}<span class="insignia">texto</span>{/if}
							</td>
							<td class="num">{d.fragmentos.toLocaleString('es-MX')}</td>
							<td>
								{d.paginas ?? '—'}
								{#if d.paginas_ocr > 0}<span class="insignia ocr">{d.paginas_ocr} con OCR</span>{/if}
							</td>
							<td class="num">{bytes(d.tamano_bytes)}</td>
							<td class="fecha">{fecha(d.subido)}</td>
							<td class="accion">
								<button class="btn icono" title="Quitar de la base" aria-label="Quitar {d.nombre}" onclick={() => (quitando = d)}>
									<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</section>

<!-- ── Probar búsqueda ── -->
<section aria-labelledby="titulo-buscar">
	<h3 id="titulo-buscar">Probar búsqueda</h3>
	<p class="ayuda">Escribe una pregunta y verás los fragmentos que el RAG encontraría para contestarla, del más parecido al menos.</p>
	<form
		method="POST"
		action="?/buscar"
		class="buscador"
		use:enhance={() => {
			buscando = true;
			return async ({ result, update }) => {
				if (!vencioEn(result)) await update({ reset: false });
				buscando = false;
			};
		}}
	>
		<input type="search" name="pregunta" required autocomplete="off" placeholder="¿Cuántos días de vacaciones tengo?" value={form?.accion === 'buscar' ? form.pregunta : ''} aria-label="Pregunta de prueba" />
		<select name="k" aria-label="Cuántos fragmentos">
			<option value="3">3 fragmentos</option>
			<option value="5" selected>5 fragmentos</option>
			<option value="10">10 fragmentos</option>
		</select>
		<button class="btn primario" disabled={buscando || !puedeIntegrar || base.fragmentos === 0}>{buscando ? 'Buscando…' : 'Buscar'}</button>
	</form>

	{#if errorDe('buscar')}
		<p class="error">{errorDe('buscar')}</p>
	{:else if resultados}
		{#if resultados.length === 0}
			<p class="vacio-lista">La base no tiene fragmentos todavía.</p>
		{:else}
			<ol class="resultados">
				{#each resultados as r, i (i)}
					<li>
						<div class="encabezado-resultado">
							<a href={urlDocumento(r.documento)} target="_blank" rel="noopener">{r.documento}</a>
							{#if paginas(r)}<span>{paginas(r)}</span>{/if}
							{#if r.ocr}<span class="insignia ocr">OCR</span>{/if}
							<span class="similitud" title="Similitud coseno entre la pregunta y el fragmento">{Math.round(r.similitud * 100)}%</span>
						</div>
						<p class="fragmento">{r.texto}</p>
					</li>
				{/each}
			</ol>
		{/if}
	{/if}
</section>

<!-- ── Agregar texto ── -->
<Modal bind:abierto={agregandoTexto} titulo="Agregar texto" ancho="36rem" {ocupado}>
	<form method="POST" action="?/texto" class="formulario" use:enhance={conModal(() => (agregandoTexto = false))}>
		<label class="campo">
			<span>Nombre</span>
			<!-- svelte-ignore a11y_autofocus -->
			<input type="text" name="nombre" maxlength="170" required autofocus autocomplete="off" placeholder="horario-de-atencion" />
			<p class="ayuda">Se guarda como un documento .txt más. Si ya existe uno con ese nombre, se reemplaza.</p>
		</label>
		<label class="campo">
			<span>Texto</span>
			<textarea name="contenido" rows="9" required autocomplete="off" placeholder={'P: ¿Cuál es el horario de atención?\nR: Lunes a viernes de 9 a 18 h.'}></textarea>
		</label>
		{#if errorDe('texto')}
			<p class="error">{errorDe('texto')}</p>
		{/if}
		<div class="botones">
			<button type="button" class="btn" onclick={() => (agregandoTexto = false)} disabled={ocupado}>Cancelar</button>
			<button type="submit" class="btn primario" disabled={ocupado}>{ocupado ? 'Integrando…' : 'Agregar'}</button>
		</div>
	</form>
</Modal>

<!-- ── Quitar documento ── -->
<Modal abierto={quitando !== null} onclose={() => (quitando = null)} titulo="¿Quitar este documento?" {ocupado}>
	{#if quitando}
		<form method="POST" action="?/quitar" class="formulario" use:enhance={conModal(() => (quitando = null))}>
			<input type="hidden" name="documento" value={quitando.nombre} />
			<p class="texto">
				Delegado dejará de usar <strong>{quitando.nombre}</strong> para contestar (se quitan sus
				{plural(quitando.fragmentos, 'fragmento')} de la base). El archivo original se queda en el historial.
			</p>
			{#if errorDe('quitar')}
				<p class="error">{errorDe('quitar')}</p>
			{/if}
			<div class="botones">
				<button type="button" class="btn" onclick={() => (quitando = null)} disabled={ocupado}>Cancelar</button>
				<button type="submit" class="btn peligro" disabled={ocupado}>{ocupado ? 'Quitando…' : 'Sí, quitar'}</button>
			</div>
		</form>
	{/if}
</Modal>

<style>
	.detalle {
		margin: 0.35rem 0 0;
		font-size: 0.85rem;
		color: rgba(255, 255, 255, 0.65);
	}

	section {
		margin-top: 1.75rem;
	}

	h3 {
		margin: 0 0 0.75rem;
		font-size: 1rem;
		color: #fff;
	}

	.avisos {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.oculto {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	/* ── Zona de subida ── */
	.zona {
		position: relative; /* contiene al input .oculto */
	}

	.zona label {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		padding: 1.75rem 1rem;
		border: 2px dashed rgba(255, 255, 255, 0.3);
		border-radius: 0.9rem;
		background: rgba(255, 255, 255, 0.04);
		text-align: center;
		cursor: pointer;
		transition:
			background 0.15s,
			border-color 0.15s;
	}

	.zona label:hover,
	.zona.encima label {
		border-color: rgba(255, 255, 255, 0.7);
		background: rgba(255, 255, 255, 0.1);
	}

	.zona input:focus-visible + label {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	.zona.apagada label {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.zona svg {
		color: rgba(255, 255, 255, 0.75);
	}

	/* ── Cola ── */
	.cola {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		margin: 0.75rem 0 0;
		padding: 0;
		list-style: none;
	}

	.cola li {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
		padding: 0.6rem 0.8rem;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 0.7rem;
		background: rgba(255, 255, 255, 0.05);
	}

	.icono-estado {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.14);
		font-weight: 700;
		font-size: 0.85rem;
	}

	.estado-procesando .icono-estado {
		animation: girar 1.2s linear infinite;
	}

	.estado-listo .icono-estado {
		background: rgba(34, 197, 94, 0.45);
	}

	.estado-duplicado .icono-estado {
		background: rgba(250, 204, 21, 0.4);
	}

	.estado-error .icono-estado {
		background: rgba(239, 68, 68, 0.55);
	}

	.estado-error .mensaje {
		color: #fecaca;
	}

	@keyframes girar {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.estado-procesando .icono-estado {
			animation: none;
		}
	}

	.cuerpo {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.nombre-archivo {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.mensaje {
		font-size: 0.85rem;
		color: rgba(255, 255, 255, 0.7);
	}

	.barra {
		height: 0.3rem;
		margin-top: 0.2rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.15);
		overflow: hidden;
	}

	.barra span {
		display: block;
		height: 100%;
		background: #fff;
		transition: width 0.2s;
	}

	.limpiar {
		margin-top: 0.6rem;
		font-size: 0.8rem;
		padding: 0.35rem 0.8rem;
	}

	/* ── Tabla ── */
	/* relative: sin él, el texto .oculto (absolute) de la cabecera escapa del recorte y
	   ensancha la página en móvil. */
	.tabla-envoltura {
		position: relative;
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}

	th {
		padding: 0.5rem 0.6rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.25);
		text-align: left;
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: rgba(255, 255, 255, 0.6);
	}

	td {
		padding: 0.55rem 0.6rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		vertical-align: middle;
	}

	td a {
		color: #fff;
		font-weight: 600;
		overflow-wrap: break-word; /* no parte "reglamento.pdf" en móvil: la tabla se desliza */
	}

	.num {
		text-align: right;
		white-space: nowrap;
	}

	.fecha {
		white-space: nowrap;
		color: rgba(255, 255, 255, 0.7);
	}

	.accion {
		width: 1%;
		text-align: right;
	}

	/* ── Búsqueda ── */
	.buscador {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
		margin-top: 0.6rem;
	}

	.buscador input {
		flex: 1 1 18rem;
	}

	.buscador select {
		flex: 0 0 auto;
		width: auto;
	}

	.buscador + p {
		margin-top: 0.75rem;
	}

	.resultados {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		margin: 0.9rem 0 0;
		padding: 0;
		list-style: none;
	}

	.resultados li {
		padding: 0.8rem 1rem;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 0.75rem;
		background: rgba(255, 255, 255, 0.05);
	}

	.encabezado-resultado {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.85rem;
		color: rgba(255, 255, 255, 0.7);
	}

	.encabezado-resultado a {
		color: #fff;
		font-weight: 600;
	}

	.similitud {
		margin-left: auto;
		font-weight: 700;
		color: #fff;
	}

	.fragmento {
		margin: 0.5rem 0 0;
		max-height: 12rem;
		overflow-y: auto;
		white-space: pre-wrap;
		font-size: 0.88rem;
		line-height: 1.5;
		color: rgba(255, 255, 255, 0.88);
	}

	/* ── Modales ── */
	.formulario {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.texto {
		margin: 0;
		line-height: 1.5;
	}

	.botones {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
	}
</style>
