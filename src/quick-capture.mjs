// Quick capture (desktop): text typed in the capture box goes under an "Inbox" bullet at the top
// of the open workspace. Each line becomes a bullet; Markdown lists, tasks and formatting work
// as in AI writes (write_notes).
import {bullet} from './domain.mjs';
import {withNodes} from './workspace-nodes.mjs';
import {applyTool} from './mcp-tools.mjs';
import {INBOX_ID,ensureInbox} from './inbox-node.mjs';

export {INBOX_ID};

/** Returns the workspace with the captured text added, and how many bullets were added. */
export function quickCapture(doc, text) {
  const next = ensureInbox(doc);
  const r = applyTool(next, 'write_notes', { parent_id: INBOX_ID, markdown: String(text) });
  return { doc: r.doc, added: r.result.ids.length };
}
