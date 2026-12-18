<!-- `@`: esta página usa solo el layout raíz, sin la cabecera ni el panel de /admin. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let campo: HTMLInputElement;
	let enviando = $state(false);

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

		<input
			bind:this={campo}
			type="password"
			name="contrasena"
			placeholder="Contraseña"
			aria-label="Contraseña"
			autocomplete="current-password"
			required
		/>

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

	input {
		box-sizing: border-box;
		width: 100%;
		padding: 0.7rem 0.85rem;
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
