export type BotConfig = {
	token: string;
	secret: string;
	safePath: string;
	botUsername: string;
};

export type BotPaths = {
	webhook: string;
	registerWebhook: string;
	unregisterWebhook: string;
};

export function getBotConfig(env: Env): BotConfig {
	const token = env.ENV_BOT_TOKEN?.trim();
	if (!token) throw new Error('Missing ENV_BOT_TOKEN');

	const secret = env.ENV_BOT_SECRET?.trim();
	if (!secret) throw new Error('Missing ENV_BOT_SECRET');

	const safePathInput = env.ENV_SAFE_PATH?.trim() ?? '';
	const safePath = safePathInput
		? `/${safePathInput.replace(/^\/+/g, '').replace(/\/+$/g, '')}`
		: '';

	const botUsername = (env.ENV_BOT_USERNAME?.trim().toLowerCase() ?? '').replace(/^@+/, '');

	return {
		token,
		secret,
		safePath,
		botUsername,
	};
}

export function getBotPaths(config: BotConfig): BotPaths {
	return {
		webhook: `${config.safePath}/endpoint`,
		registerWebhook: `${config.safePath}/registerWebhook`,
		unregisterWebhook: `${config.safePath}/unRegisterWebhook`,
	};
}

