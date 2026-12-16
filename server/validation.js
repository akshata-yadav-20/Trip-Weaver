import { AppError } from './errors.js';

export function formatZodIssues(error) {
  const fields = {};
  for (const issue of error.issues || []) {
    const key = issue.path?.length ? issue.path.join('.') : '_form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

export function parseOrThrow(schema, data, message = 'Please check the information you entered.') {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new AppError(400, 'VALIDATION_ERROR', message, formatZodIssues(result.error));
  }
  return result.data;
}
