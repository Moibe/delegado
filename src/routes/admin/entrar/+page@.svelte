<!-- `@`: esta página usa solo el layout raíz, sin la cabecera ni el panel de /admin. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let campo: HTMLInputElement;
	let enviando = $state(false);
	let visible = $state(false);

	$effect(() => {
		campo.focus();
	});
</script>

<svelte:head>
	<title>Entrar · Delegado</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="lienzo">
	<form
		class="tarjeta"
		method="POST"
		use:enhance={() => {
			enviando = true;
			return async ({ result, update }) => {
				await update();
				enviando = false;
				// Contraseña equivocada: queda seleccionada para reescribirla de corrido.
				if (result.type === 'failure') campo.select();
			};
		}}
	>
		<p class="marca">Delegado</p>
		<h1>Administración</h1>

		<div class="campo-clave">
			<input
				bind:this={campo}
				type={visible ? 'text' : 'password'}
				name="contrasena"
				placeholder="Contraseña"
				aria-label="Contraseña"
				autocomplete="current-password"
				required
			/>
			<button
				type="button"
				class="ojito"
				aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
				aria-pressed={visible}
				onclick={() => {
					visible = !visible;
					campo.focus();
				}}
			>
				<svg
					viewBox="0 0 24 24"
					width="20"
					height="20"
					aria-hidden="true"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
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

		{#if form?.error}
			<p class="error" role="alert">{form.error}</p>
		{/if}

		<button type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
	</form>
</main>

<style>
	.lienzo {
		box-sizing: border-box;
		min-height: 100vh;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem 1.5rem 12vh;
	}

	/* Mismo vidrio que el campo de pregunta y el panel de /admin. */
	.tarjeta {
		box-sizing: border-box;
		width: 100%;
		max-width: 22rem;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.75rem;
		border: 1px solid rgba(255, 255, 255, 0.22);
		border-radius: 1rem;
		background: rgba(255, 255, 255, 0.1);
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
		box-shadow: 0 12px 40px rgba(10, 20, 60, 0.35);
	}

	.marca {
		margin: 0;
		font-size: 0.8rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: rgba(255, 255, 255, 0.65);
	}

	h1 {
		margin: 0 0 0.5rem;
		font-size: 1.5rem;
		font-weight: 700;
		color: #fff;
		text-shadow: 0 0 10px rgba(255, 255, 255, 0.2);
	}

	.campo-clave {
		position: relative;
	}

	input {
		box-sizing: border-box;
		width: 100%;
		/* A la derecha deja lugar para el ojito. */
		padding: 0.7rem 2.9rem 0.7rem 0.85rem;
		border: 1px solid rgba(255, 255, 255, 0.28);
		border-radius: 0.6rem;
		background: rgba(255, 255, 255, 0.08);
		color: #fff;
		font: inherit;
		/* 16px: con menos, Safari en iPhone hace zoom al enfocar. */
		font-size: 1rem;
		outline: none;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}

	input::placeholder {
		color: rgba(255, 255, 255, 0.55);
	}

	input:focus {
		border-color: rgba(255, 255, 255, 0.6);
		box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.12);
	}

	/* Chrome pinta de blanco el campo que autocompleta y el texto en negro. Esto lo deja en
	   vidrio con texto blanco: el fondo de autollenado tarda "horas" en aplicarse. */
	input:-webkit-autofill {
		-webkit-text-fill-color: #fff;
		caret-color: #fff;
		transition: background-color 9999s ease-out 0s;
	}

	.ojito {
		position: absolute;
		top: 50%;
		right: 0.35rem;
		transform: translateY(-50%);
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 0;
		border-radius: 0.45rem;
		background: transparent;
		color: rgba(255, 255, 255, 0.7);
		font-weight: normal;
		cursor: pointer;
		transition:
			color 0.15s,
			background 0.15s;
	}

	.ojito:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.12);
		color: #fff;
	}

	.error {
		margin: 0;
		font-size: 0.9rem;
		color: #ffd0d0;
	}

	button {
		padding: 0.7rem;
		border: 0;
		border-radius: 0.6rem;
		background: #fff;
		color: #1e3a8a;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		transition: background 0.15s;
	}

	button:hover:not(:disabled) {
		background: #e3e9ff;
	}

	button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	button:disabled {
		opacity: 0.7;
		cursor: default;
	}
</style>
