export interface FriendlyError {
  statusCode: number;
  code: string;
  message: string;
  fields?: Record<string, string[]>;
  requestId?: string;
}
export function databaseError(code: string): FriendlyError {
  const known: Record<string, [number, string, string]> = {
    '23505': [
      409,
      'ALREADY_EXISTS',
      'A record with these details already exists. Please use different details.',
    ],
    '23503': [
      409,
      'RELATED_RECORD',
      'This item is linked to another record. Refresh the page and try again.',
    ],
    '23502': [
      400,
      'REQUIRED_FIELD',
      'Some required information is missing. Check the form and try again.',
    ],
    '23514': [400, 'INVALID_DETAILS', 'Some details are not valid. Check the form and try again.'],
    '22001': [400, 'TEXT_TOO_LONG', 'Some text is too long. Shorten it and try again.'],
    '22P02': [
      400,
      'INVALID_VALUE',
      'Some information is in the wrong format. Check the form and try again.',
    ],
    '22007': [400, 'INVALID_DATE', 'A date is not valid. Choose a valid date and time.'],
    '40001': [
      409,
      'SAVE_CONFLICT',
      'Another change happened at the same time. Refresh the page and try again.',
    ],
    '40P01': [409, 'SAVE_CONFLICT', 'We could not save these changes yet. Please try again.'],
    '53300': [503, 'SERVICE_BUSY', 'The service is busy. Please try again in a moment.'],
    '57P01': [
      503,
      'SERVICE_UNAVAILABLE',
      'The service is temporarily unavailable. Please try again shortly.',
    ],
    ECONNREFUSED: [
      503,
      'SERVICE_UNAVAILABLE',
      'We cannot reach the data service right now. Please try again shortly.',
    ],
    ECONNRESET: [
      503,
      'CONNECTION_INTERRUPTED',
      'The connection was interrupted. Please try again.',
    ],
    ETIMEDOUT: [504, 'SERVICE_TIMEOUT', 'This is taking longer than expected. Please try again.'],
    ENOSPC: [
      503,
      'STORAGE_UNAVAILABLE',
      'File storage is temporarily unavailable. Please try again later.',
    ],
    EACCES: [
      503,
      'STORAGE_UNAVAILABLE',
      'We could not access file storage. Please contact the administrator.',
    ],
  };
  const error = known[code];
  return error
    ? { statusCode: error[0], code: error[1], message: error[2] }
    : {
        statusCode: 500,
        code: 'UNEXPECTED_ERROR',
        message:
          'Something went wrong. Please try again. If it continues, contact the administrator with the reference number.',
      };
}
export function friendlyFieldMessage(field: string, constraint: string): string {
  const names: Record<string, string> = {
    mediaIds: 'Attachments',
    eventDate: 'Start date',
    endDate: 'End date',
    videoUrl: 'Video link',
    externalUrl: 'Website link',
    doi: 'DOI',
    revision: 'Content version',
    kind: 'Content type',
    password: 'Password',
    email: 'Email address',
    slug: 'Page address',
    title: 'Title',
    body: 'Content',
    summary: 'Summary',
    name: 'Name',
    role: 'Role',
    country: 'Country',
    page: 'Page number',
    limit: 'Results per page',
  };
  const name =
    names[field] || field.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  if (constraint === 'whitelistValidation') return `${name} is not an accepted field.`;
  if (constraint === 'isEmail') return 'Enter a valid email address.';
  if (constraint === 'isUrl') return `${name} must be a complete http or https link.`;
  if (constraint === 'isIso8601') return `${name} must be a valid date and time.`;
  if (constraint === 'isUuid')
    return `${name} contains an invalid reference. Refresh and choose it again.`;
  if (constraint === 'isIn') return `Choose a valid ${name.toLowerCase()}.`;
  if (constraint === 'isArray' || constraint === 'arrayMaxSize')
    return 'Choose up to 30 valid attachments.';
  if (constraint === 'isBoolean') return `${name} must be enabled or disabled.`;
  if (constraint === 'matches')
    return field === 'password'
      ? 'Use at least 12 characters, with uppercase and lowercase letters and a number.'
      : field === 'slug'
        ? 'Use lowercase letters, numbers and single hyphens for the page address.'
        : field === 'doi'
          ? 'Enter a DOI beginning with 10., such as 10.1234/example.'
          : `Check the format of ${name.toLowerCase()}.`;
  if (constraint === 'isLength')
    return field === 'password'
      ? 'Password must contain between 12 and 128 characters.'
      : `${name} is missing, too short or too long. Check the field guidance.`;
  if (['isInt', 'min', 'max'].includes(constraint))
    return `Enter a valid ${name.toLowerCase()} within the allowed range.`;
  return `Check ${name.toLowerCase()}; it is missing or has an invalid format.`;
}
