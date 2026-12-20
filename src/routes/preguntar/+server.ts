import { json } from '@sveltejs/kit';
import { ErrorApi, llamarApi } from '#lib/server/api.ts';
import { HISTORIAL_RESPUESTA_MAX, HISTORIAL_TURNOS, type TurnoPrevio } from '#lib/tipos.ts';
import type { RequestHandler } from './$types';

// La pregunta de la portada. Es pública (no pasa por el candado de /admin): valida, limita y le
// pasa la pregunta a delegado-api, y su respuesta (streaming, una línea JSON por evento) va
// directo al navegador, sin esperar a que termine.

const PREGUNTA_MAX = 2000; // el mismo tope que el API
// La conversación previa viaja con cada pregunta. El cuerpo se acota aquí porque el
// BODY_SIZE_LIMIT de la app (60M) está pensado para las subidas de /admin; lo que manda la
// página ya recortado (4 × (2,000 + 6,000) caracteres) cabe de sobra.
const CUERPO_MAX = 100_000;

// Cada pregunta cuesta en OpenAI: un tope por IP evita que un script vacíe el saldo. Vive en
// memoria (se reinicia con el proceso), suficiente para una sola instancia.
const VENTANA_MS = 10 * 60_000;
const MAX_POR_VENTANA = 30;
const recientes = new Map<string, number[]>();

/** Segundos que faltan para poder preguntar otra vez, o 0 si ya puede (y lo anota). */
function esperaPara(ip: string): number {
	const ahora = Date.now();
	if (recientes.size > 5000) {
		for (const [clave, marcas] of recientes) {
			if (marcas.at(-1)! <= ahora - VENTANA_MS) recientes.delete(clave);
		}
	}
	const marcas = (recientes.get(ip) ?? []).filter((t) => t > ahora - VENTANA_MS);
	if (marcas.length >= MAX_POR_VENTANA) {
		recientes.set(ip, marcas);
		return Math.ceil((marcas[0] + VENTANA_MS - ahora) / 1000);
	}
	marcas.push(ahora);
	recientes.set(ip, marcas);
	return 0;
}

const NO_DISPONIBLE = 'Delegado no está disponible en este momento. Intenta más tarde.';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (Number(request.headers.get('content-length') ?? 0) > CUERPO_MAX) {
		return json({ mensaje: 'La conversación es demasiado larga. Empieza una nueva.' }, { status: 413 });
	}
	let pregunta = '';
	let historial: TurnoPrevio[] = [];
	try {
		const cuerpo = JSON.parse(await request.text()) as { pregunta?: unknown; historial?: unknown };
		if (typeof cuerpo.pregunta === 'string') pregunta = cuerpo.pregunta.trim();
		if (Array.isArray(cuerpo.historial)) {
			historial = cuerpo.historial
				.filter((t): t is TurnoPrevio => typeof t?.pregunta === 'string' && typeof t?.respuesta === 'string')
				.slice(-HISTORIAL_TURNOS)
				.map((t) => ({ pregunta: t.pregunta.slice(0, PREGUNTA_MAX), respuesta: t.respuesta.slice(0, HISTORIAL_RESPUESTA_MAX) }));
		}
	} catch {
		// cuerpo inválido: cae en "Escribe una pregunta."
	}
	if (!pregunta) return json({ mensaje: 'Escribe una pregunta.' }, { status: 400 });
	if (pregunta.length > PREGUNTA_MAX) {
		return json({ mensaje: `La pregunta no puede pasar de ${PREGUNTA_MAX.toLocaleString('es-MX')} caracteres.` }, { status: 400 });
	}

	// En el droplet la app solo escucha en 127.0.0.1 detrás de nginx, que siempre reescribe
	// X-Real-IP con la IP de quien se conecta: se puede confiar en ella. En local no hay proxy.
	const ip = request.headers.get('x-real-ip') ?? getClientAddress();
	const espera = esperaPara(ip);
	if (espera > 0) {
		const minutos = Math.ceil(espera / 60);
		return json(
			{ mensaje: `Hiciste muchas preguntas seguidas. Intenta de nuevo en ${minutos} minuto${minutos === 1 ? '' : 's'}.` },
			{ status: 429, headers: { 'retry-after': String(espera) } }
		);
	}

	let respuesta: Response;
	try {
		respuesta = await llamarApi('/preguntar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ pregunta, historial })
		});
	} catch (e) {
		const error = e instanceof ErrorApi ? e : new ErrorApi(500, NO_DISPONIBLE, true);
		return json({ mensaje: error.interno ? NO_DISPONIBLE : error.message }, { status: error.estado });
	}

	return new Response(respuesta.body, {
		headers: {
			'content-type': 'application/x-ndjson; charset=utf-8',
			'cache-control': 'no-store',
			// Que nginx no junte la respuesta en su búfer: cada pedazo debe llegar en cuanto sale.
			'x-accel-buffering': 'no'
		}
	});
};
