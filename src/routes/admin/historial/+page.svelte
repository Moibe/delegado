<script lang="ts">
	import { bytes, fecha, plural } from '#lib/formato.ts';
	import type { ElementoHistorial } from '#lib/tipos.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type Grupo = { base: string; nombre: string; activa: boolean; elementos: ElementoHistorial[] };

	// Bases vivas primero, luego las borradas; dentro de cada una, lo más reciente arriba.
	const grupos = $derived.by(() => {
		const porBase = new Map<string, Grupo>();
		for (const e of data.elementos) {
			let g = porBase.get(e.base);
			if (!g) {
				g = { base: e.base, nombre: e.base_nombre, activa: e.base_activa, elementos: [] };
				porBase.set(e.base, g);
			}
			g.elementos.push(e);
		}
		const lista = [...porBase.values()];
		for (const g of lista) g.elementos.sort((a, b) => b.modificado.localeCompare(a.modificado));
		return lista.sort((a, b) => Number(b.activa) - Number(a.activa) || a.nombre.localeCompare(b.nombre, 'es'));
	});

	const urlDocumento = (e: ElementoHistorial) => `/admin/bases/${e.base}/documentos/${encodeURIComponent(e.documento)}`;
</script>

<p class="migas"><a href="/admin">Administración</a> / <span>Historial</span></p>

<div class="titulo-seccion">
	<div>
		<h2>Historial de documentos</h2>
		<p class="detalle">
			Todos los archivos que se han subido, aunque ya se hayan quitado de su base o la base se haya borrado. Los originales nunca se
			eliminan.
		</p>
	</div>
</div>

{#if data.error}
	<p class="error">{data.error}</p>
{:else if grupos.length === 0}
	<p class="vacio-lista">Todavía no se ha subido ningún documento.</p>
{:else}
	{#each grupos as g (g.base)}
		<section>
			<h3>
				{#if g.activa}
					<a href="/admin/bases/{g.base}">{g.nombre}</a>
				{:else}
					{g.nombre}
				{/if}
				<code>{g.base}</code>
				{#if !g.activa}<span class="insignia apagada">base borrada</span>{/if}
				<span class="cuantos">{plural(g.elementos.length, 'archivo')}</span>
			</h3>
			<ul>
				{#each g.elementos as e (e.documento)}
					<li class:inactivo={!e.activo}>
						<a href={urlDocumento(e)} target="_blank" rel="noopener">{e.documento}</a>
						{#if !e.activo && g.activa}<span class="insignia apagada">quitado</span>{/if}
						<span class="meta">{bytes(e.tamano_bytes)} · {fecha(e.modificado)}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
{/if}

<style>
	.detalle {
		margin: 0.35rem 0 0;
		max-width: 44rem;
		font-size: 0.85rem;
		line-height: 1.45;
		color: rgba(255, 255, 255, 0.65);
	}

	section {
		margin-top: 1.5rem;
	}

	h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 0.6rem;
		font-size: 1rem;
	}

	h3 a {
		color: #fff;
	}

	.cuantos {
		margin-left: auto;
		font-size: 0.8rem;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.6);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
		padding: 0.55rem 0.2rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		font-size: 0.9rem;
	}

	li a {
		color: #fff;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	li.inactivo a {
		color: rgba(255, 255, 255, 0.6);
		font-weight: 400;
	}

	.meta {
		margin-left: auto;
		font-size: 0.8rem;
		white-space: nowrap;
		color: rgba(255, 255, 255, 0.6);
	}
</style>
