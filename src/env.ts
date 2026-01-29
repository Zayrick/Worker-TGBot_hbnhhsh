export {};

declare global {
	interface Env {
		ENV_BOT_TOKEN: string;
		ENV_BOT_SECRET: string;
		ENV_SAFE_PATH?: string;
		ENV_BOT_USERNAME?: string;
	}
}

