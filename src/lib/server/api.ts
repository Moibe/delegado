import { API_TOKEN, API_URL } from '$app/env/private';

// Cliente de delegado-api. Solo corre en el servidor de SvelteKit: el navegador habla con
// los endpoints de /admin (protegidos por el candado) y estos llaman al API con el token.

export class ErrorApi extends Error {
	constructor(
		public estado: number,
		mensaje: string,
		/** Falla de nuestra infraestructura (falta el token, el API no contesta), no del API.
		 *  Su mensaje sirve en /admin pero no se le muestra a quien pregunta en la portada. */
		public interno = false
	) {
		super(mensaje);
	}
}

// FastAPI manda los errores como { detail: "texto" } o, si falla la validación, como
// { detail: [{ msg, loc, ... }] }.
function mensajeDelCuerpo(cuerpo: unknown, estado: number): string {
	if (cuerpo && typeof cuerpo === 'object' && 'detail' in cuerpo) {
		const detalle = (cuerpo as { detail: unknown }).detail;
		if (typeof detalle === 'string') return detalle;
		if (Array.isArray(detalle)) {
			return detalle.map((e) => (e && typeof e === 'object' && 'msg' in e ? String(e.msg) : String(e))).join('; ');
		}
	}
	return `delegado-api respondió ${estado}.`;
}

/** La respuesta cruda (para pasar archivos tal cual). Lanza ErrorApi si no es 2xx. */
export async function llamarApi(ruta: string, init: RequestInit = {}): Promise<Response> {
	if (!API_TOKEN) throw new ErrorApi(503, 'Falta API_TOKEN en el .env de delegado.', true);

	const headers = new Headers(init.headers);
	headers.set('x-api-token', API_TOKEN);

	let respuesta: Response;
	try {
		respuesta = await fetch(`${API_URL}${ruta}`, { ...init, headers });
	} catch {
		throw new ErrorApi(503, 'No se pudo conectar con delegado-api. ¿Está corriendo?', true);
	}
	if (!respuesta.ok) {
		const cuerpo = await respuesta.json().catch(() => null);
		throw new ErrorApi(respuesta.status, mensajeDelCuerpo(cuerpo, respuesta.status));
	}
	return respuesta;
}

/** Llamada JSON. Con `json` el método por defecto es POST. */
export async function api<T>(ruta: string, opciones: { metodo?: string; json?: unknown } = {}): Promise<T> {
	const conCuerpo = opciones.json !== undefined;
	const respuesta = await llamarApi(ruta, {
		method: opciones.metodo ?? (conCuerpo ? 'POST' : 'GET'),
		headers: conCuerpo ? { 'content-type': 'application/json' } : undefined,
		body: conCuerpo ? JSON.stringify(opciones.json) : undefined
	});
	return (await respuesta.json()) as T;
}

export const mensajeDe = (e: unknown) =>
	e instanceof ErrorApi ? e.message : e instanceof Error ? e.message : String(e);

export const estadoDe = (e: unknown) => (e instanceof ErrorApi ? e.estado : 500);

/** Un segmento de ruta del API (nombres de documento con espacios, acentos, #, ?...). */
export const seg = (texto: string) => encodeURIComponent(texto);
