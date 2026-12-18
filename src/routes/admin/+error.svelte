<script lang="ts">
	import { page } from '$app/state';
</script>

<p class="migas"><a href="/admin">Administración</a></p>

<div class="falla">
	<h2>{page.status === 404 ? 'No se encontró' : 'Algo salió mal'}</h2>
	<p class="error">{page.error?.message ?? 'Error desconocido.'}</p>
	<a class="btn" href="/admin/bases">Volver a las bases</a>
</div>

<style>
	.falla {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1rem;
	}
</style>
