import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { BackupLibrary } from '../lib/library.mjs';

const library = new BackupLibrary();
const server = new McpServer({ name: 'htransferps5', version: '1.0.0' });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const spanish = process.env.HTRANSFER_LANGUAGE === 'es';
const phrase = (en, es) => spanish ? es : en;
const idInput = z.object({ id: z.string().uuid().describe(phrase('Backup ID returned by list_backups', 'Identificador de copia devuelto por list_backups')) }).strict();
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
      INVALID_ID: phrase('The backup ID is invalid.', 'El identificador de la copia no es válido.'),
      NOT_FOUND: phrase('The backup was not found.', 'No se encontró la copia.'),
      INVALID_BACKUP: phrase('The backup record is damaged.', 'El registro de la copia está dañado.'),
    };
    const text = Object.hasOwn(messages, error.code) ? messages[error.code] : phrase('Could not read the local backup library.', 'No se pudo leer la biblioteca local.');
    return { isError: true, content: [{ type: 'text', text }] };
  }
}

server.registerTool('list_backups', {
  title: phrase('List local backups', 'Listar copias locales'),
  description: phrase('Lists IDs, user-provided names, creation times, file counts and byte totals in the local backup library.',
    'Lista los identificadores, nombres, fechas de creación, número de archivos y tamaños de las copias locales.'),
  inputSchema: z.object({}).strict(),
  outputSchema: z.object({ backups: z.array(summarySchema) }).strict(),
  annotations: readOnly,
}, () => respond(async () => ({ backups: (await library.list()).map(publicSummary) })));

server.registerTool('get_backup', {
  title: phrase('Get a local backup summary', 'Consultar una copia local'),
  description: phrase('Returns the summary of a single local backup by ID.', 'Devuelve el resumen de una copia local a partir de su identificador.'),
  inputSchema: idInput,
  outputSchema: summarySchema,
  annotations: readOnly,
}, ({ id }) => respond(async () => publicSummary(await library.details(id))));

server.registerTool('verify_backup', {
  title: phrase('Verify a local backup', 'Verificar una copia local'),
  description: phrase('Checks local backup integrity and returns the counts of missing, changed and unexpected files.',
    'Comprueba la integridad de la copia y devuelve el número de archivos ausentes, modificados e inesperados.'),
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
