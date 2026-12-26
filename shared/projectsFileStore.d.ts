import type { IncomingMessage, ServerResponse } from 'node:http';

export function sanitizeSlug(raw: string): string;
export function summarizeProjectRow(row: Record<string, unknown>): Record<string, unknown>;
export function readLocalProjects(storePath: string): Array<Record<string, unknown>>;
export function getLocalProject(storePath: string, slug: string): Record<string, unknown> | null;
export function deleteLocalProject(storePath: string, slug: string): boolean;
export function upsertLocalProject(storePath: string, item: Record<string, unknown>): Record<string, unknown>;
export function isAuthorizedAdmin(
  req: IncomingMessage,
  adminToken?: string,
  options?: { allowInsecureDev?: boolean }
): boolean;
export function handleProjectsApiRequest(opts: {
  storePath: string;
  req: IncomingMessage;
  res: ServerResponse;
  adminToken?: string;
  allowInsecureDev?: boolean;
}): Promise<boolean>;
export function handleLiveSyncRequest(
  filePath: string,
  req: IncomingMessage,
  res: ServerResponse
): Promise<void>;
