import { getBotConfig, getBotPaths } from './config';
import { apiUrl } from './services/telegram';
import { onMessage } from './handlers/message';

type TelegramUpdate = {
	message?: unknown;
};

export async function handleRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
	const config = getBotConfig(env);
	const paths = getBotPaths(config);
	const url = new URL(request.url);

	if (url.pathname === paths.webhook) {
		return handleWebhook(request, config, ctx);
	}

	if (url.pathname === paths.registerWebhook) {
		return registerWebhook(url, config, paths.webhook);
	}

	if (url.pathname === paths.unregisterWebhook) {
		return unregisterWebhook(config);
	}

	return new Response(null, { status: 404 });
}

async function handleWebhook(request: Request, config: ReturnType<typeof getBotConfig>, ctx: ExecutionContext): Promise<Response> {
	if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

	const secretToken = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
	if (secretToken !== config.secret) return new Response('Unauthorized', { status: 403 });

	const update = (await request.json()) as TelegramUpdate;
	ctx.waitUntil(onUpdate(update, config));
	return new Response('Ok');
}

async function onUpdate(update: TelegramUpdate, config: ReturnType<typeof getBotConfig>): Promise<void> {
	if (update.message && typeof update.message === 'object' && update.message !== null) {
		await onMessage(update.message as any, config);
	}
}

async function registerWebhook(requestUrl: URL, config: ReturnType<typeof getBotConfig>, webhookPath: string): Promise<Response> {
	const webhookUrl = `${requestUrl.origin}${webhookPath}`;
	const response = await fetch(
		apiUrl(config, 'setWebhook', {
			url: webhookUrl,
			secret_token: config.secret,
		}),
	);
	const data = (await response.json()) as any;
	return new Response(data?.ok ? 'Ok' : JSON.stringify(data, null, 2));
}

async function unregisterWebhook(config: ReturnType<typeof getBotConfig>): Promise<Response> {
	const response = await fetch(apiUrl(config, 'setWebhook', { url: '' }));
	const data = (await response.json()) as any;
	return new Response(data?.ok ? 'Ok' : JSON.stringify(data, null, 2));
}

