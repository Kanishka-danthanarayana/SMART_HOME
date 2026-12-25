import type { IncomingMessage, ServerResponse } from 'node:http';

export function sanitizeSlug(raw: string): string;
export function upsertLocalProject(storePath: string, item: Record<string, unknown>): Record<string, unknown>;
export function handleProjectsApiRequest(opts: {
  storePath: string;
  req: IncomingMessage;
  res: ServerResponse;
  adminToken?: string;
}): Promise<boolean>;
export function handleLiveSyncRequest(
  filePath: string,
  req: IncomingMessage,
  res: ServerResponse
): Promise<void>;
