import { CORS_HEADERS, PagesEnv } from './_shared';

export const onRequest = async (context: {
  request: Request;
  env: PagesEnv;
  next: () => Promise<Response>;
}) => {
  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }

  const response = await context.next();
  const nextHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    if (!nextHeaders.has(k)) {
      nextHeaders.set(k, v);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
};
