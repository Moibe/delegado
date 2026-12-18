import { json, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { esAdmin } from '#lib/server/admin.ts';

const ENTRAR = '/admin/entrar';

// La ruta como la ve el router de SvelteKit, que decodifica `%xx` antes de buscar la página. Sin
// esto, `/%61dmin` llegaría a /admin sin pasar por el candado.
function rutaDecodificada(event: RequestEvent) {
	try {
		return decodeURI(event.url.pathname);
	} catch {
		return event.url.pathname;
	}
}

const esZonaAdmin = (ruta: string) => ruta === '/admin' || ruta.startsWith('/admin/');

// ¿La pidió el navegador al navegar, o SvelteKit por él (__data.json, actions con use:enhance)?
// A esas se les contesta con un redirect a la entrada. A un fetch del JS propio no: seguiría el
// redirect en silencio hasta el HTML de la entrada con status 200 y creería que todo salió bien.
// A ese se le da 401. (Mismo criterio que inventario-ti.)
function esNavegacion(event: RequestEvent) {
	return (
		event.isDataRequest ||
		event.request.headers.get('x-sveltekit-action') === 'true' ||
		(event.request.headers.get('accept') ?? '').includes('text/html')
	);
}

// El candado de /admin vive aquí y no en un +layout.server.ts: el load de un layout solo corre al
// pintar una página, y una form action o un +server.ts se ejecutarían sin pasar por él.
export const handle: Handle = async ({ event, resolve }) => {
	const ruta = rutaDecodificada(event);

	if (esZonaAdmin(ruta) && ruta !== ENTRAR && !(await esAdmin(event.cookies))) {
		if (!esNavegacion(event)) {
			return json({ mensaje: 'Necesitas entrar a /admin.' }, { status: 401 });
		}
		redirect(303, ENTRAR);
	}

	return resolve(event);
};
