import { estadoDe, llamarApi, mensajeDe, seg } from '#lib/server/api.ts';
import type { RequestHandler } from './$types';

// El original de un documento, para verlo en otra pestaña. Funciona también con documentos
// ya quitados o de bases borradas (los enlaces del historial pasan por aquí).
export const GET: RequestHandler = async ({ params }) => {
	try {
		const respuesta = await llamarApi(`/bases/${seg(params.base)}/documentos/${seg(params.documento)}`);
		let tipo = respuesta.headers.get('content-type') ?? 'application/octet-stream';
		// Un .md llega como text/markdown y el navegador lo descarga en vez de mostrarlo.
		if (tipo.startsWith('text/')) tipo = 'text/plain; charset=utf-8';
		return new Response(respuesta.body, {
			headers: {
				'content-type': tipo,
				'content-disposition': respuesta.headers.get('content-disposition') ?? 'inline',
				'cache-control': 'private, no-store'
			}
		});
	} catch (e) {
		return new Response(mensajeDe(e), {
			status: estadoDe(e),
			headers: { 'content-type': 'text/plain; charset=utf-8' }
		});
	}
};
