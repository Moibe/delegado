import { api, mensajeDe } from '#lib/server/api.ts';
import type { ElementoHistorial } from '#lib/tipos.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	try {
		return { elementos: await api<ElementoHistorial[]>('/historial'), error: null };
	} catch (e) {
		return { elementos: [] as ElementoHistorial[], error: mensajeDe(e) };
	}
};
