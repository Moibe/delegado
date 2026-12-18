import { json } from '@sveltejs/kit';
import { api, estadoDe, mensajeDe, seg } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

// Avance de un documento en la cola de ingesta (el panel lo consulta cada segundo y pico).
export const GET: RequestHandler = async ({ params }) => {
	try {
		return json(await api(`/trabajos/${seg(params.trabajo)}`), { headers: { 'cache-control': 'no-store' } });
	} catch (e) {
		return json({ mensaje: mensajeDe(e) }, { status: estadoDe(e) });
	}
};
