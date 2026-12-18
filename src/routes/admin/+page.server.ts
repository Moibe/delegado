import { api, mensajeDe } from '#lib/server/api.ts';
import type { Base } from '#lib/tipos.ts';
import type { PageServerLoad } from './$types';

// Los números de las tarjetas. Si el API no responde, las tarjetas salen igual, sin números.
export const load: PageServerLoad = async () => {
	try {
		const bases = await api<Base[]>('/bases');
		return {
			bases: bases.length,
			documentos: bases.reduce((total, b) => total + b.documentos, 0),
			error: null
		};
	} catch (e) {
		return { bases: null, documentos: null, error: mensajeDe(e) };
	}
};
