export async function schoolRequest(method, path) {
  if (method !== 'GET' || path !== '/api/submissions') throw new Error('Preview is read only');
  return { items: [{studentId:'preview-mia', classId:'class-preview-a', status:'pending'}] };
}
