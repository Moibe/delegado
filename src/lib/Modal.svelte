<!--
	Modal del panel, sobre <dialog>: el navegador da gratis la capa superior, el foco
	atrapado adentro y cerrar con Escape. Clic afuera también cierra, salvo mientras
	`ocupado` (una acción en curso no debe quedar a medias por un clic perdido).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		abierto = $bindable(false),
		titulo,
		ocupado = false,
		ancho = '30rem',
		onclose,
		children
	}: {
		abierto?: boolean;
		titulo: string;
		ocupado?: boolean;
		ancho?: string;
		/** Para quien no usa bind:abierto (p. ej. abre el modal según un $state con datos). */
		onclose?: () => void;
		children: Snippet;
	} = $props();

	const uid = $props.id();
	let dialogo: HTMLDialogElement;

	$effect(() => {
		if (abierto && !dialogo.open) dialogo.showModal();
		else if (!abierto && dialogo.open) dialogo.close();
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialogo}
	aria-labelledby="{uid}-titulo"
	style:--ancho={ancho}
	onclose={() => {
		abierto = false;
		onclose?.();
	}}
	oncancel={(e) => {
		if (ocupado) e.preventDefault();
	}}
	onclick={(e) => {
		// El clic cae en el <dialog> mismo solo cuando es afuera de la tarjeta (el fondo).
		if (e.target === dialogo && !ocupado) abierto = false;
	}}
>
	<div class="tarjeta">
		<h2 id="{uid}-titulo">{titulo}</h2>
		{#if abierto}
			{@render children()}
		{/if}
	</div>
</dialog>

<style>
	dialog {
		box-sizing: border-box;
		width: min(var(--ancho), calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: 1rem;
		background: rgba(30, 58, 138, 0.88);
		-webkit-backdrop-filter: blur(20px);
		backdrop-filter: blur(20px);
		box-shadow: 0 24px 60px rgba(5, 10, 40, 0.55);
		color: rgba(255, 255, 255, 0.95);
	}

	dialog::backdrop {
		background: rgba(10, 20, 60, 0.55);
		-webkit-backdrop-filter: blur(2px);
		backdrop-filter: blur(2px);
	}

	.tarjeta {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 1.5rem;
	}

	.tarjeta h2 {
		margin: 0;
		font-size: 1.2rem;
		color: #fff;
	}
</style>
