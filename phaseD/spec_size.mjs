import fs from 'node:fs';
export const MAX_SPEC_BYTES = 12288;
// Shared facts attachments are allowed. A second task hidden in an attachment is not an exception.
export function specSizeIssue(file, read = f => fs.readFileSync(f)) {
  const bytes = Buffer.byteLength(read(file));
  return bytes > MAX_SPEC_BYTES ? `SPEC_TOO_BIG ${file} ${bytes} bytes > ${MAX_SPEC_BYTES}; split the deliverable; not queued` : null;
}
