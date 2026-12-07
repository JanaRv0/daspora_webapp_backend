import { Catch, ExceptionFilter, ArgumentsHost, HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { databaseError, FriendlyError } from './error-response';
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    const http = host.switchToHttp(),
      res = http.getResponse(),
      req = http.getRequest();
    const requestId = req.requestId || randomUUID();
    let friendly: FriendlyError;
    if (error instanceof HttpException) {
      const status = error.getStatus(),
        body = error.getResponse();
      const message = typeof body === 'string' ? body : (body as any).message;
      const defaults: Record<number, [string, string]> = {
        400: ['INVALID_REQUEST', 'Check the information you entered and try again.'],
        401: ['SIGN_IN_REQUIRED', 'Your session has ended. Please sign in again.'],
        403: ['ACCESS_DENIED', 'You do not have permission to do this.'],
        404: [
          'NOT_FOUND',
          'This item could not be found. It may have been removed or is not available to you.',
        ],
        409: ['CONFLICT', 'This item changed or already exists. Refresh the page and try again.'],
        413: ['FILE_TOO_LARGE', 'This file is too large. Choose a file smaller than 10 MB.'],
        429: [
          'TOO_MANY_REQUESTS',
          'You have made several requests in a short time. Please wait a minute and try again.',
        ],
      };
      const [code, fallback] = defaults[status] || [
        'REQUEST_FAILED',
        'We could not complete this request. Please try again.',
      ];
      const isDefault = [
        'Forbidden resource',
        'Unauthorized',
        'Not Found',
        'Bad Request',
        'ThrottlerException: Too Many Requests',
        'Forbidden',
        'File too large',
        'Too Many Requests',
        'Unexpected field',
      ].includes(message as string);
      friendly = {
        statusCode: status,
        code,
        message:
          typeof message === 'string' && message.startsWith('Validation failed')
            ? 'This link contains an invalid item reference. Refresh the page and try again.'
            : status >= 500
              ? 'The service is temporarily unavailable. Please try again shortly.'
              : typeof message === 'string' && !isDefault
                ? message
                : fallback,
        ...(typeof body === 'object' && (body as any).fields
          ? { fields: (body as any).fields, code: 'VALIDATION_FAILED' }
          : {}),
      };
      if (
        status === 400 &&
        /JSON|Unexpected token|Expected property name|Unterminated string|Unexpected end of/.test(
          String(message),
        )
      )
        friendly = {
          statusCode: 400,
          code: 'INVALID_SUBMISSION',
          message: 'We could not read this submission. Refresh the page and try again.',
        };
    } else if (error?.type === 'entity.parse.failed') {
      friendly = {
        statusCode: 400,
        code: 'INVALID_SUBMISSION',
        message: 'We could not read this submission. Refresh the page and try again.',
      };
    } else if (error?.type === 'entity.too.large') {
      friendly = {
        statusCode: 413,
        code: 'SUBMISSION_TOO_LARGE',
        message: 'This submission is too large. Shorten the content and try again.',
      };
    } else {
      const code = error?.driverError?.code || error?.code || '';
      friendly = databaseError(code);
      if (code === '23505') {
        const constraint = String(error?.driverError?.constraint || '');
        const detail = String(error?.driverError?.detail || '');
        if (/email/i.test(constraint + ' ' + detail))
          friendly = {
            statusCode: 409,
            code: 'EMAIL_IN_USE',
            message: 'This email address is already in use. Use another email address.',
            fields: { email: ['This email address is already in use.'] },
          };
        else if (/slug/i.test(constraint + ' ' + detail))
          friendly = {
            statusCode: 409,
            code: 'PAGE_ADDRESS_IN_USE',
            message:
              'This page address is already in use for this content type. Choose another address.',
            fields: { slug: ['Choose a different page address.'] },
          };
      }
      console.error(
        JSON.stringify({
          requestId,
          code: error?.driverError?.code || error?.code || 'unknown',
          name: error?.name || 'Error',
          message: error?.message,
        }),
      );
    }
    res.setHeader('X-Request-ID', requestId);
    return res.status(friendly.statusCode).json({ ...friendly, requestId });
  }
}
