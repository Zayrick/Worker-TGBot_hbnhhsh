import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index';

// For now, you'll need to do something like this to get a correctly-typed
// `Request` to pass to `worker.fetch()`.
const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

const TEST_ENV: Env = {
	ENV_BOT_TOKEN: 'TEST_TOKEN',
	ENV_BOT_SECRET: 'TEST_SECRET',
	ENV_SAFE_PATH: '',
	ENV_BOT_USERNAME: '',
};

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('/nbnhhsh', () => {
	it('queries nbnhhsh and replies via Telegram', async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

			if (url.includes('lab.magiconch.com/api/nbnhhsh/guess')) {
				expect(init?.method).toBe('POST');
				expect(init?.headers).toMatchObject({ 'content-type': 'application/json' });
				expect(init?.body).toContain('yyds');
				return new Response(JSON.stringify([{ name: 'yyds', trans: ['永远的神'] }]), {
					status: 200,
					headers: { 'content-type': 'application/json' },
				});
			}

			if (url.includes('api.telegram.org/botTEST_TOKEN/sendMessage')) {
				expect(init?.method).toBe('POST');
				expect(init?.headers).toMatchObject({ 'content-type': 'application/json' });
				const body = JSON.parse(String(init?.body ?? '{}'));
				expect(body.chat_id).toBe(123);
				expect(body.text).toContain('永远的神');
				return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), {
					status: 200,
					headers: { 'content-type': 'application/json' },
				});
			}

			throw new Error(`Unexpected fetch: ${url}`);
		});
		vi.stubGlobal('fetch', fetchMock as any);

		const update = {
			message: {
				message_id: 1,
				chat: { id: 123 },
				text: '/nbnhhsh yyds',
			},
		};

		const request = new IncomingRequest('http://example.com/endpoint', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'X-Telegram-Bot-Api-Secret-Token': 'TEST_SECRET',
			},
			body: JSON.stringify(update),
		});

		const ctx = createExecutionContext();
		const response = await worker.fetch(request, TEST_ENV, ctx);
		await waitOnExecutionContext(ctx);

		expect(await response.text()).toBe('Ok');
		expect(fetchMock.mock.calls.some(([input]) => String(input).includes('lab.magiconch.com/api/nbnhhsh/guess'))).toBe(
			true,
		);
		expect(
			fetchMock.mock.calls.some(([input]) => String(input).includes('api.telegram.org/botTEST_TOKEN/sendMessage')),
		).toBe(true);
	});

	it('rejects webhook with wrong secret token', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock as any);

		const update = { message: { message_id: 1, chat: { id: 123 }, text: '/nbnhhsh yyds' } };
		const request = new IncomingRequest('http://example.com/endpoint', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'X-Telegram-Bot-Api-Secret-Token': 'WRONG_SECRET',
			},
			body: JSON.stringify(update),
		});

		const ctx = createExecutionContext();
		const response = await worker.fetch(request, TEST_ENV, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(403);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
