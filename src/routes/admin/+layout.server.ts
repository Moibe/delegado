import type { LayoutServerLoad } from './$types';

// El candado está en hooks.server.ts. Este load existe solo para que cada navegación del cliente
// dentro de /admin pase por el servidor (y por el candado): al leer `url`, SvelteKit lo vuelve a
// pedir en cada cambio de ruta en vez de dejarlo en caché. Si la sesión vence a medio uso, la
// siguiente navegación manda a la entrada en vez de pintar la página.
export const load: LayoutServerLoad = ({ url }) => {
	void url.pathname;
	return {};
};
