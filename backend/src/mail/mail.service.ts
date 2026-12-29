import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MailMessage } from '../invoices/ports/document-ports';
import { MailSendError } from './mail-send.error';

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 10_000;

interface BrevoAttachment {
  content: string;
  name: string;
}

interface BrevoPayload {
  sender: { email: string };
  to: Array<{ email: string }>;
  subject: string;
  textContent: string;
  htmlContent?: string;
  attachment?: BrevoAttachment[];
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey: string;
  private readonly senderEmail: string;

  constructor(@Optional() config?: ConfigService) {
    this.apiKey =
      config?.get<string>('BREVO_API_KEY') ?? process.env.BREVO_API_KEY ?? '';
    this.senderEmail =
      config?.get<string>('BREVO_SENDER_EMAIL') ??
      process.env.BREVO_SENDER_EMAIL ??
      '';
  }

  async envoyerEmail(message: MailMessage): Promise<void> {
    if (!this.apiKey) throw new MailSendError('BREVO_API_KEY manquante.');
    if (!this.senderEmail) {
      throw new MailSendError('BREVO_SENDER_EMAIL manquante.');
    }

    const payload: BrevoPayload = {
      sender: { email: this.senderEmail },
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
      ...(message.html !== undefined ? { htmlContent: message.html } : {}),
      ...(message.attachments && message.attachments.length > 0
        ? {
            attachment: message.attachments.map((a) => ({
              content: a.content.toString('base64'),
              name: a.filename,
            })),
          }
        : {}),
    };

    let response: Response;
    try {
      response = await fetch(BREVO_ENDPOINT, {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.name : 'inconnue';
      this.logger.warn(`Échec réseau Brevo (${reason}).`);
      throw new MailSendError(
        `Échec réseau lors de l'envoi de l'email (${reason}).`,
      );
    }

    if (!response.ok) {
      this.logger.warn(`Brevo a répondu ${response.status}.`);
      throw new MailSendError(
        `Brevo a refusé l'envoi (HTTP ${response.status}).`,
        response.status,
      );
    }
  }
}
