import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { BackupLibrary } from '../lib/library.mjs';

const library = new BackupLibrary();
const server = new McpServer({ name: 'htransferps5', version: '1.0.0' });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const idInput = z.object({ id: z.string().uuid().describe('Backup ID returned by list_backups') }).strict();
const count = z.number().int().nonnegative();

const summarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  createdAt: z.string(),
  fileCount: count,
  bytes: count,
}).strict();

function publicSummary({ id, name, createdAt, fileCount, bytes }) {
  return { id, name, createdAt, fileCount, bytes };
}

async function respond(operation) {
  try {
    const result = await operation();
    return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] };
  } catch (error) {
    const messages = {
      INVALID_ID: 'The backup ID is invalid.',
      NOT_FOUND: 'The backup was not found.',
      INVALID_BACKUP: 'The backup record is damaged.',
    };
    const text = Object.hasOwn(messages, error.code) ? messages[error.code] : 'Could not read the local backup library.';
    return { isError: true, content: [{ type: 'text', text }] };
  }
}

server.registerTool('list_backups', {
  title: 'List local backups',
  description: 'Lists IDs, user-provided names, creation times, file counts and byte totals in the local backup library.',
  inputSchema: z.object({}).strict(),
  outputSchema: z.object({ backups: z.array(summarySchema) }).strict(),
  annotations: readOnly,
}, () => respond(async () => ({ backups: (await library.list()).map(publicSummary) })));

server.registerTool('get_backup', {
  title: 'Get a local backup summary',
  description: 'Returns the summary of a single local backup by ID.',
  inputSchema: idInput,
  outputSchema: summarySchema,
  annotations: readOnly,
}, ({ id }) => respond(async () => publicSummary(await library.details(id))));

server.registerTool('verify_backup', {
  title: 'Verify a local backup',
  description: 'Checks local backup integrity and returns the counts of missing, changed and unexpected files.',
  inputSchema: idInput,
  outputSchema: z.object({
    ok: z.boolean(),
    missing: count,
    changed: count,
    unexpected: count,
    checked: count,
  }).strict(),
  annotations: readOnly,
}, ({ id }) => respond(async () => {
  const { ok, missing, changed, unexpected, checked } = await library.verify(id);
  return { ok, missing: missing.length, changed: changed.length, unexpected: unexpected.length, checked };
}));

await server.connect(new StdioServerTransport());
