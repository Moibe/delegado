import { defineEnvVars } from '@sveltejs/kit/env';

// Variables de entorno de la app (SvelteKit 3). Las privadas se importan de `$app/env/private`,
// que solo se puede usar en código de servidor. Se leen al arrancar el proceso: en el droplet salen
// de ~/code/delegado/.env, que el deploy carga antes del `pm2 start`.
export const variables = defineEnvVars({
	ADMIN_PASSWORD: {
		description: 'Contraseña de /admin. Si falta, en producción /admin queda cerrado.',
		// Opcional: devolver undefined es válido. El candado decide qué hacer si no está.
		schema: (valor) => valor || undefined
	},
	API_URL: {
		description: 'Dónde escucha delegado-api. En el droplet y en local es el mismo puerto.',
		schema: (valor) => (valor || 'http://127.0.0.1:8008').replace(/\/+$/, '')
	},
	API_TOKEN: {
		description: 'Secreto compartido con delegado-api (header X-Api-Token). Mismo valor en los dos .env.',
		schema: (valor) => valor || undefined
	}
});
