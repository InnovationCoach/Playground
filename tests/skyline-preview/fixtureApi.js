import { edmentum, submissions } from './records.js';
export class ApiError extends Error { constructor({ code, message, status }) { super(message); this.code = code; this.status = status; } }
export async function schoolRequest(method, path) {
  (window.__fixtureCalls ||= []).push(`${method} ${path}`);
  if (path.startsWith('/api/submissions/mine')) return { items: submissions };
  if (path.startsWith('/api/edmentum/student/dashboard')) return edmentum();
  throw new ApiError({ code: 'NOT_FOUND', message: `No fixture for ${method} ${path}`, status: 404 });
}
export const apiRequest = (...args) => schoolRequest(...args);
export const request = apiRequest;
