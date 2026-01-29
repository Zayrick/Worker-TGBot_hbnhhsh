import type { BotConfig } from '../config';
import { sendMessage } from '../services/telegram';
import { arrangeTrans, guessNbnhhsh, type NbnhhshTag } from '../services/nbnhhsh';

type TelegramMessage = {
	message_id: number;
	chat: { id: number; type?: string };
	from?: { id: number };
	text?: string;
	caption?: string;
	reply_to_message?: TelegramMessage;
};

function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
}

function extractTextFromMessage(msg: TelegramMessage | undefined): string {
	return (msg?.text ?? msg?.caption ?? '').trim();
}

function parseCommand(messageText: string, config: BotConfig): { command: string; argsText: string } | null {
	if (!messageText.startsWith('/')) return null;

	const [commandWithMention, ...rest] = messageText.split(' ');
	const [commandBaseRaw, mentionedBotRaw] = commandWithMention.split('@');

	if (mentionedBotRaw && config.botUsername && mentionedBotRaw.toLowerCase() !== config.botUsername) {
		return null;
	}

	return {
		command: commandBaseRaw.toLowerCase(),
		argsText: rest.join(' ').trim(),
	};
}

function formatTags(tags: NbnhhshTag[]): string {
	return tags
		.map(tag => {
			const name = escapeHtml(tag.name);
			if (Array.isArray(tag.trans) && tag.trans.length > 0) {
				const lines = arrangeTrans(tag.trans).map(tran => {
					const base = `- ${escapeHtml(tran.text)}`;
					return tran.sub ? `${base} <i>(${escapeHtml(tran.sub)})</i>` : base;
				});
				return `<b>${name}</b>\n${lines.join('\n')}`;
			}

			if (tag.trans === null) return `<b>${name}</b>\n- 无对应文字`;

			if (Array.isArray(tag.inputting) && tag.inputting.length > 0) {
				const guesses = tag.inputting.map(s => escapeHtml(s)).join(' / ');
				return `<b>${name}</b>\n- 有可能是：${guesses}`;
			}

			return `<b>${name}</b>\n- 尚未录入`;
		})
		.join('\n\n');
}

function chunkByParagraphs(text: string, maxChunkSize: number): string[] {
	const paragraphs = text.split('\n\n');
	const chunks: string[] = [];
	let current = '';

	for (const paragraph of paragraphs) {
		const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
		if (candidate.length > maxChunkSize) {
			if (current) chunks.push(current);
			current = paragraph;
		} else {
			current = candidate;
		}
	}

	if (current) chunks.push(current);
	return chunks.length > 0 ? chunks : [''];
}

export async function onMessage(message: TelegramMessage, config: BotConfig): Promise<void> {
	const chatId = message.chat.id;
	const messageText = extractTextFromMessage(message);
	const parsed = parseCommand(messageText, config);
	if (!parsed) return;

	if (parsed.command !== '/nbnhhsh') return;

	let inputText = parsed.argsText;
	if (!inputText && message.reply_to_message) {
		inputText = extractTextFromMessage(message.reply_to_message);
	}

	if (!inputText) {
		await sendMessage(config, {
			chatId,
			replyToMessageId: message.message_id,
			text: '用法：/nbnhhsh 缩写\n也支持：回复一条消息后发送 /nbnhhsh',
		});
		return;
	}

	let tags: NbnhhshTag[];
	try {
		tags = await guessNbnhhsh(inputText);
	} catch {
		await sendMessage(config, {
			chatId,
			replyToMessageId: message.message_id,
			text: '查询失败，请稍后再试。',
		});
		return;
	}

	if (tags.length === 0) {
		await sendMessage(config, {
			chatId,
			replyToMessageId: message.message_id,
			text: '没有识别到可查询的缩写（需包含至少 2 位字母/数字）。',
		});
		return;
	}

	const text = formatTags(tags);
	const chunks = chunkByParagraphs(text, 3500);
	for (let i = 0; i < chunks.length; i++) {
		await sendMessage(config, {
			chatId,
			replyToMessageId: i === 0 ? message.message_id : undefined,
			text: chunks[i],
		});
	}
}
