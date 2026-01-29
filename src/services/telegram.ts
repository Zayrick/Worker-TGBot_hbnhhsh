import type { BotConfig } from '../config';

export function apiUrl(config: BotConfig, methodName: string, params?: Record<string, string>): string {
	const query = params ? `?${new URLSearchParams(params).toString()}` : '';
	return `https://api.telegram.org/bot${config.token}/${methodName}${query}`;
}

export type SendMessageParams = {
	chatId: number;
	text: string;
	replyToMessageId?: number;
};

export async function sendMessage(config: BotConfig, params: SendMessageParams): Promise<unknown> {
	const body: Record<string, unknown> = {
		chat_id: params.chatId,
		text: params.text,
		parse_mode: 'HTML',
		disable_web_page_preview: true,
	};
	if (typeof params.replyToMessageId === 'number') body.reply_to_message_id = params.replyToMessageId;

	const response = await fetch(apiUrl(config, 'sendMessage'), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body),
	});
	return response.json();
}
