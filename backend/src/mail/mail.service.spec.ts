import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';
import { MailSendError } from './mail-send.error';

function configWith(values: Record<string, string>): ConfigService {
  const fake = {
    get: (key: string): string | undefined => values[key],
    getOrThrow: (key: string): string => {
      const v = values[key];
      if (v === undefined) throw new Error(`Missing ${key}`);
      return v;
    },
  };
  return fake as unknown as ConfigService;
}

describe('MailService', () => {
  const originalFetch = global.fetch;
  const apiKey = 'xkeysib-TEST-NE-DOIT-PAS-FUIR';
  const sender = 'facture@demo.test';

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('appelle Brevo avec le bon payload et la pièce jointe base64', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockResolvedValue({ ok: true, status: 201 });

    const service = new MailService(
      configWith({ BREVO_API_KEY: apiKey, BREVO_SENDER_EMAIL: sender }),
    );
    const pdf = Buffer.from('%PDF-1.7 test');
    await service.envoyerEmail({
      to: 'client@example.test',
      subject: 'Facture FAC-2026-03-001',
      text: 'Bonjour',
      html: '<p>Bonjour</p>',
      attachments: [
        {
          filename: 'FAC-2026-03-001.pdf',
          content: pdf,
          contentType: 'application/pdf',
        },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0] as [string, RequestInit];
    const [url, init] = call;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['api-key']).toBe(apiKey);
    expect(headers['content-type']).toBe('application/json');
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const body = JSON.parse(init.body as string) as {
      sender: { email: string };
      to: Array<{ email: string }>;
      subject: string;
      textContent: string;
      htmlContent?: string;
      attachment?: Array<{ content: string; name: string }>;
    };
    expect(body.sender).toEqual({ email: sender });
    expect(body.to).toEqual([{ email: 'client@example.test' }]);
    expect(body.subject).toBe('Facture FAC-2026-03-001');
    expect(body.textContent).toBe('Bonjour');
    expect(body.htmlContent).toBe('<p>Bonjour</p>');
    expect(body.attachment).toEqual([
      { content: pdf.toString('base64'), name: 'FAC-2026-03-001.pdf' },
    ]);
  });

  it('lève MailSendError sur réponse non-2xx', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockResolvedValue({ ok: false, status: 401 });

    const service = new MailService(
      configWith({ BREVO_API_KEY: apiKey, BREVO_SENDER_EMAIL: sender }),
    );
    await expect(
      service.envoyerEmail({
        to: 'client@example.test',
        subject: 'Facture',
        text: 'Bonjour',
      }),
    ).rejects.toBeInstanceOf(MailSendError);
  });

  it('lève MailSendError sur timeout (rejet AbortSignal)', async () => {
    const fetchMock = global.fetch as jest.Mock;
    const timeoutError = new Error('The operation was aborted.');
    timeoutError.name = 'TimeoutError';
    fetchMock.mockRejectedValue(timeoutError);

    const service = new MailService(
      configWith({ BREVO_API_KEY: apiKey, BREVO_SENDER_EMAIL: sender }),
    );
    await expect(
      service.envoyerEmail({
        to: 'client@example.test',
        subject: 'Facture',
        text: 'Bonjour',
      }),
    ).rejects.toBeInstanceOf(MailSendError);
  });

  it('ne loggue jamais la clé API', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    const service = new MailService(
      configWith({ BREVO_API_KEY: apiKey, BREVO_SENDER_EMAIL: sender }),
    );
    await expect(
      service.envoyerEmail({
        to: 'client@example.test',
        subject: 'Facture',
        text: 'Bonjour',
      }),
    ).rejects.toBeInstanceOf(MailSendError);

    const allLogged = warnSpy.mock.calls.flat().join(' ');
    expect(allLogged).not.toContain(apiKey);
    warnSpy.mockRestore();
  });
});
