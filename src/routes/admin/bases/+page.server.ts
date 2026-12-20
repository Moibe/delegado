import { fail, redirect } from '@sveltejs/kit';
import { api, estadoDe, mensajeDe, seg } from '#lib/server/api.ts';
import type { Base, EstadoApi } from '#lib/tipos.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	try {
		const [bases, estado] = await Promise.all([api<Base[]>('/bases'), api<EstadoApi>('/estado')]);
		return { bases, estado, error: null };
	} catch (e) {
		return { bases: [] as Base[], estado: null, error: mensajeDe(e) };
	}
};

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? '').trim();

export const actions: Actions = {
	crear: async ({ request }) => {
		const datos = await request.formData();
		const valores = {
			nombre: texto(datos, 'nombre'),
			modelo_embedding: texto(datos, 'modelo_embedding'),
			chunk_size: Number(texto(datos, 'chunk_size'))
		};
		let base: Base;
		try {
			base = await api<Base>('/bases', { json: valores });
		} catch (e) {
			return fail(estadoDe(e), { accion: 'crear', error: mensajeDe(e) });
		}
		redirect(303, `/admin/bases/${base.id}`);
	},

	renombrar: async ({ request }) => {
		const datos = await request.formData();
		try {
			await api(`/bases/${seg(texto(datos, 'base'))}`, { metodo: 'PATCH', json: { nombre: texto(datos, 'nombre') } });
		} catch (e) {
			return fail(estadoDe(e), { accion: 'renombrar', error: mensajeDe(e) });
		}
		return { accion: 'renombrar' };
	},

	principal: async ({ request }) => {
		const datos = await request.formData();
		try {
			await api('/principal', { metodo: 'PUT', json: { base: texto(datos, 'base') } });
		} catch (e) {
			return fail(estadoDe(e), { accion: 'principal', error: mensajeDe(e) });
		}
		return { accion: 'principal' };
	},

	borrar: async ({ request }) => {
		const datos = await request.formData();
		try {
			await api(`/bases/${seg(texto(datos, 'base'))}`, { metodo: 'DELETE' });
		} catch (e) {
			return fail(estadoDe(e), { accion: 'borrar', error: mensajeDe(e) });
		}
		return { accion: 'borrar' };
	}
};
