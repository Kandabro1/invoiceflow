import { HttpException, HttpStatus } from '@nestjs/common';

export interface ValidationDetail {
  field: string;
  message: string;
}

/**
 * Erreur métier : le filtre global lit `code` dans la réponse.
 * Codes du contrat : EMAIL_ALREADY_USED, INVALID_CREDENTIALS, etc.
 */
export class BusinessError extends HttpException {
  constructor(
    status: HttpStatus,
    code: string,
    message: string,
    details?: ValidationDetail[],
  ) {
    super({ statusCode: status, code, message, details }, status);
  }
}
