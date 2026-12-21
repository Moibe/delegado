import type { RequestHandler } from './$types';

// ¿Sigue viva la sesión? Si ya venció, el candado (hooks.server.ts) contesta 401 antes de llegar
// aquí. La página de una base lo pregunta antes de mandar cada archivo (ver #lib/sesion.svelte.ts).
export const GET: RequestHandler = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
