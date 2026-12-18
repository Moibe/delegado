import { error, fail } from '@sveltejs/kit';
import { api, estadoDe, mensajeDe, seg } from '#lib/server/api.ts';
import type { Base, Documento, EstadoApi, Resultado, Trabajo } from '#lib/tipos.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const base = seg(params.base);
	try {
		const [info, documentos, trabajos, estado] = await Promise.all([
			api<Base>(`/bases/${base}`),
			api<Documento[]>(`/bases/${base}/documentos`),
			api<Trabajo[]>(`/bases/${base}/trabajos`),
			api<EstadoApi>('/estado')
		]);
		return { base: info, documentos, trabajos, estado };
	} catch (e) {
		error(estadoDe(e) === 404 ? 404 : 502, mensajeDe(e));
	}
};

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? '').trim();

export const actions: Actions = {
	texto: async ({ params, request }) => {
		const datos = await request.formData();
		try {
			const r = await api<{ estado: string; mensaje?: string; documento: string; fragmentos?: number; reemplazo?: boolean }>(
				`/bases/${seg(params.base)}/textos`,
				{ json: { nombre: texto(datos, 'nombre'), contenido: String(datos.get('contenido') ?? '') } }
			);
			const mensaje =
				r.estado === 'duplicado'
					? (r.mensaje ?? 'Ese texto ya estaba en la base.')
					: `${r.reemplazo ? 'Se reemplazó' : 'Se agregó'} «${r.documento}» (${r.fragmentos} fragmento${r.fragmentos === 1 ? '' : 's'}).`;
			return { accion: 'texto', mensaje, duplicado: r.estado === 'duplicado' };
		} catch (e) {
			return fail(estadoDe(e), { accion: 'texto', error: mensajeDe(e) });
		}
	},

	quitar: async ({ params, request }) => {
		const datos = await request.formData();
		const documento = texto(datos, 'documento');
		try {
			await api(`/bases/${seg(params.base)}/documentos/${seg(documento)}`, { metodo: 'DELETE' });
		} catch (e) {
			return fail(estadoDe(e), { accion: 'quitar', error: mensajeDe(e) });
		}
		return { accion: 'quitar', mensaje: `Se quitó «${documento}» de la base.` };
	},

	buscar: async ({ params, request }) => {
		const datos = await request.formData();
		const pregunta = texto(datos, 'pregunta');
		const k = Number(texto(datos, 'k')) || 4;
		try {
			const resultados = await api<Resultado[]>(`/bases/${seg(params.base)}/buscar`, { json: { pregunta, k } });
			return { accion: 'buscar', pregunta, resultados };
		} catch (e) {
			return fail(estadoDe(e), { accion: 'buscar', pregunta, error: mensajeDe(e) });
		}
	}
};
