<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Modal from '#lib/Modal.svelte';
	import { plural } from '#lib/formato.ts';
	import { conSesion, vencioEn } from '#lib/sesion.svelte.ts';
	import type { Base } from '#lib/tipos.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let creando = $state(false);
	let renombrando = $state<Base | null>(null);
	let borrando = $state<Base | null>(null);
	let ocupado = $state(false);

	// Cierra el modal solo si la acción salió bien; si falló, el error se ve adentro. Con la sesión
	// vencida, el modal de la sesión se abre encima y este se queda como estaba.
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

	const errorDe = (accion: string) => (form?.accion === accion ? form?.error : null);
</script>

<p class="migas"><a href="/admin">Administración</a> / <span>Bases de conocimiento</span></p>

<div class="titulo-seccion">
	<h2>Bases de conocimiento</h2>
	<button class="btn primario" onclick={() => (creando = true)} disabled={!!data.error}>
		<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
		Nueva base
	</button>
</div>

<div class="avisos">
	{#if data.error}
		<p class="error">No se pudo consultar el RAG: {data.error}</p>
	{/if}
	{#if data.estado && !data.estado.openai}
		<p class="aviso">Falta <code>OPENAI_API_KEY</code> en el .env de delegado-api: sin ella no se pueden integrar documentos ni buscar.</p>
	{/if}
	{#if data.estado && !data.estado.ocr.disponible}
		<p class="aviso">El servidor no tiene OCR (tesseract con español y poppler): los PDFs escaneados no se podrán leer. Los que traen texto sí.</p>
	{/if}
	{#if errorDe('borrar')}
		<p class="error">{errorDe('borrar')}</p>
	{/if}
	{#if errorDe('principal')}
		<p class="error">{errorDe('principal')}</p>
	{/if}
</div>

{#if !data.error && data.bases.length === 0}
	<div class="vacio-lista">
		<p>Aún no hay bases de conocimiento.</p>
		<p class="ayuda">Una base agrupa documentos sobre un tema. Crea la primera y súbele documentos.</p>
	</div>
{:else}
	<ul class="bases">
		{#each data.bases as base (base.id)}
			<li>
				<a class="principal" href="/admin/bases/{base.id}">
					<span class="nombre">
						{base.nombre} <code>{base.id}</code>
						{#if base.principal}
							<span class="insignia portada" title="La página principal contesta con esta base">Página principal</span>
						{/if}
					</span>
					<span class="detalle">
						{plural(base.documentos, 'documento')} · {plural(base.fragmentos, 'fragmento')} · {base.modelo_embedding} · fragmentos de {base.chunk_size.toLocaleString('es-MX')} caracteres
					</span>
				</a>
				<div class="acciones">
					{#if !base.principal}
						<form method="POST" action="?/principal" use:enhance={conSesion}>
							<input type="hidden" name="base" value={base.id} />
							<button class="btn icono" title="Usar en la página principal" aria-label="Usar {base.nombre} en la página principal">
								<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></svg>
							</button>
						</form>
					{/if}
					<button class="btn icono" title="Renombrar" aria-label="Renombrar {base.nombre}" onclick={() => (renombrando = base)}>
						<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
					</button>
					<button class="btn icono" title="Borrar" aria-label="Borrar {base.nombre}" onclick={() => (borrando = base)}>
						<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
					</button>
				</div>
			</li>
		{/each}
	</ul>
{/if}

{#if data.estado}
	<!-- Qué ve el API, sin valores: si entró cada key de OpenAI y si hay OCR. -->
	<p class="servicios">
		<span class:si={data.estado.openai_keys.principal}>Key principal de OpenAI</span>
		<span class:si={data.estado.openai_keys.respaldo}>Key de respaldo</span>
		<span class:si={data.estado.ocr.disponible}>OCR</span>
	</p>
{/if}

<!-- ── Nueva base ── -->
<Modal bind:abierto={creando} titulo="Nueva base de conocimiento" {ocupado}>
	{#if data.estado}
		<form method="POST" action="?/crear" class="formulario" use:enhance={conModal(() => (creando = false))}>
			<label class="campo">
				<span>Nombre</span>
				<!-- svelte-ignore a11y_autofocus -->
				<input type="text" name="nombre" maxlength="120" required autofocus autocomplete="off" placeholder="Ej. Reglamento interno" />
			</label>
			<label class="campo">
				<span>Modelo de embedding</span>
				<select name="modelo_embedding">
					{#each data.estado.modelos_embedding as modelo (modelo)}
						<option value={modelo} selected={modelo === data.estado.modelo_embedding_default}>{modelo}</option>
					{/each}
				</select>
				<p class="ayuda">Convierte el texto en vectores. No se puede cambiar después: la base entera usa el mismo.</p>
			</label>
			<label class="campo">
				<span>Tamaño de fragmento (caracteres)</span>
				<input type="number" name="chunk_size" required min={data.estado.chunk.min} max={data.estado.chunk.max} step="50" value={data.estado.chunk.default} />
				<p class="ayuda">Cada documento se corta en pedazos de este tamaño. Más chico: respuestas más puntuales; más grande: más contexto por pedazo. Entre {data.estado.chunk.min} y {data.estado.chunk.max.toLocaleString('es-MX')}.</p>
			</label>
			{#if errorDe('crear')}
				<p class="error">{errorDe('crear')}</p>
			{/if}
			<div class="botones">
				<button type="button" class="btn" onclick={() => (creando = false)} disabled={ocupado}>Cancelar</button>
				<button type="submit" class="btn primario" disabled={ocupado}>{ocupado ? 'Creando…' : 'Crear base'}</button>
			</div>
		</form>
	{/if}
</Modal>

<!-- ── Renombrar ── -->
<Modal abierto={renombrando !== null} onclose={() => (renombrando = null)} titulo="Renombrar base" {ocupado}>
	{#if renombrando}
		<form method="POST" action="?/renombrar" class="formulario" use:enhance={conModal(() => (renombrando = null))}>
			<input type="hidden" name="base" value={renombrando.id} />
			<label class="campo">
				<span>Nombre</span>
				<!-- svelte-ignore a11y_autofocus -->
				<input type="text" name="nombre" maxlength="120" required autofocus autocomplete="off" value={renombrando.nombre} />
				<p class="ayuda">Solo cambia cómo se muestra. El identificador <code>{renombrando.id}</code> se queda igual.</p>
			</label>
			{#if errorDe('renombrar')}
				<p class="error">{errorDe('renombrar')}</p>
			{/if}
			<div class="botones">
				<button type="button" class="btn" onclick={() => (renombrando = null)} disabled={ocupado}>Cancelar</button>
				<button type="submit" class="btn primario" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
			</div>
		</form>
	{/if}
</Modal>

<!-- ── Borrar ── -->
<Modal abierto={borrando !== null} onclose={() => (borrando = null)} titulo="¿Borrar esta base?" {ocupado}>
	{#if borrando}
		<form method="POST" action="?/borrar" class="formulario" use:enhance={conModal(() => (borrando = null))}>
			<input type="hidden" name="base" value={borrando.id} />
			<p class="texto">
				Se borra <strong>{borrando.nombre}</strong> con sus {plural(borrando.documentos, 'documento')}: delegado ya no
				podrá buscar en ellos. Los archivos originales se quedan en el historial.
			</p>
			{#if errorDe('borrar')}
				<p class="error">{errorDe('borrar')}</p>
			{/if}
			<div class="botones">
				<button type="button" class="btn" onclick={() => (borrando = null)} disabled={ocupado}>Cancelar</button>
				<button type="submit" class="btn peligro" disabled={ocupado}>{ocupado ? 'Borrando…' : 'Sí, borrar'}</button>
			</div>
		</form>
	{/if}
</Modal>

<style>
	.avisos {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		margin-bottom: 1rem;
	}

	.avisos:empty {
		display: none;
	}

	.servicios {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.1rem;
		margin: auto 0 0;
		padding-top: 1.5rem;
		font-size: 0.8rem;
		color: rgba(255, 255, 255, 0.5);
	}

	.servicios span::before {
		content: '–';
		display: inline-block;
		width: 1.1em;
		font-weight: 700;
	}

	.servicios span.si {
		color: rgba(255, 255, 255, 0.85);
	}

	.servicios span.si::before {
		content: '✓';
		color: #86efac;
	}

	.bases {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.bases li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem 0.75rem 0.5rem 0.5rem;
		border: 1px solid rgba(255, 255, 255, 0.18);
		border-radius: 0.85rem;
		background: rgba(255, 255, 255, 0.06);
		transition:
			background 0.15s,
			border-color 0.15s;
	}

	.bases li:hover {
		background: rgba(255, 255, 255, 0.1);
		border-color: rgba(255, 255, 255, 0.32);
	}

	.principal {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.5rem;
		border-radius: 0.6rem;
		color: inherit;
		text-decoration: none;
	}

	.principal:focus-visible {
		outline: 2px solid #fff;
	}

	.nombre {
		font-weight: 700;
		color: #fff;
	}

	.insignia.portada {
		margin-left: 0.25rem;
		vertical-align: 0.1em;
		background: rgba(134, 239, 172, 0.22);
		color: #dcfce7;
	}

	.detalle {
		font-size: 0.85rem;
		color: rgba(255, 255, 255, 0.65);
	}

	.acciones {
		display: flex;
		gap: 0.4rem;
	}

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
		margin-top: 0.25rem;
	}

	.vacio-lista p {
		margin: 0 0 0.35rem;
	}
</style>
