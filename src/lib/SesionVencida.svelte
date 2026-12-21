<!--
	Sesión vencida en el panel: se abre cuando el candado rechaza algo (ver #lib/sesion.svelte.ts).
	Entra ahí mismo con la acción de /admin/entrar, sin salir de la página. No se cierra con Escape
	ni con un clic afuera: sin sesión no funciona nada del panel.
-->
<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Modal from '#lib/Modal.svelte';
	import { sesion, sesionRenovada } from '#lib/sesion.svelte.ts';

	let campo: HTMLInputElement | undefined = $state();
	let visible = $state(false);
	let enviando = $state(false);
	let error = $state<string | null>(null);

	const entrar: SubmitFunction = () => {
		enviando = true;
		error = null;
		// Sin update(): la acción manda a /admin cuando la contraseña es buena, y aquí la página
		// se queda como estaba.
		return async ({ result }) => {
			enviando = false;
			if (result.type === 'redirect') {
				visible = false;
				sesionRenovada();
			} else {
				const mensaje = result.type === 'failure' ? result.data?.error : null;
				error = typeof mensaje === 'string' ? mensaje : 'No se pudo entrar. Intenta de nuevo.';
				campo?.select();
			}
		};
	};
</script>

<Modal abierto={sesion.vencida} titulo="Tu sesión venció" ancho="25rem" ocupado>
	<form method="POST" action="/admin/entrar" class="formulario" use:enhance={entrar}>
		<p class="texto">Escribe otra vez la contraseña para seguir. Lo que tienes en pantalla se queda como está.</p>
		<div class="campo-clave">
			<!-- svelte-ignore a11y_autofocus -->
			<input
				bind:this={campo}
				type={visible ? 'text' : 'password'}
				name="contrasena"
				placeholder="Contraseña"
				aria-label="Contraseña"
				autocomplete="current-password"
				required
				autofocus
			/>
			<button
				type="button"
				class="ojito"
				aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
				aria-pressed={visible}
				onclick={() => {
					visible = !visible;
					campo?.focus();
				}}
			>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					{#if visible}
						<path
							d="M10.73 5.08A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.67 2.68M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61M9.88 9.88a3 3 0 1 0 4.24 4.24M2 2l20 20"
						/>
					{:else}
						<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
						<circle cx="12" cy="12" r="3" />
					{/if}
				</svg>
			</button>
		</div>
		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}
		<div class="botones">
			<button type="submit" class="btn primario" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
		</div>
	</form>
</Modal>

<style>
	.formulario {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.texto {
		margin: 0;
		line-height: 1.5;
	}

	.campo-clave {
		position: relative;
	}

	/* A la derecha deja lugar para el ojito. */
	.campo-clave input {
		padding-right: 2.75rem;
	}

	.ojito {
		position: absolute;
		top: 50%;
		right: 0.3rem;
		transform: translateY(-50%);
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 0.45rem;
		background: transparent;
		color: rgba(255, 255, 255, 0.7);
		cursor: pointer;
		transition:
			color 0.15s,
			background 0.15s;
	}

	.ojito:hover {
		background: rgba(255, 255, 255, 0.12);
		color: #fff;
	}

	.ojito:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 1px;
	}

	.botones {
		display: flex;
		justify-content: flex-end;
	}
</style>
