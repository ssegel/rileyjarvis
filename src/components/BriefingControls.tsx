import { useState } from "react";
import type { RickyArtifact, RickyToolCall } from "../vite-env";

const categories = ["Priority", "Commitment", "Follow-up", "Project"] as const;
type Category = (typeof categories)[number];

function addItem(category: Category, text: string): RickyToolCall {
  const operation = "add";
  if (category === "Priority") return { name: "memory_priorities", arguments: { operation, item: { text } } };
  if (category === "Project") return { name: "memory_active_projects", arguments: { operation, item: { name: text } } };
  const scope = category === "Commitment" ? "commitments" : "follow_ups";
  return { name: "working_context_items", arguments: { operation, scope, item: { text } } };
}

async function execute(call: RickyToolCall) {
  const result = await window.jarvis.executeTool(call);
  if (!result.ok) throw new Error(result.error || result.message || "Jarvis could not complete the request.");
  return result;
}

export function BriefingControls({ disabled, onShow }: {
  disabled: boolean;
  onShow: (artifact: RickyArtifact) => void;
}) {
  const [category, setCategory] = useState<Category>("Priority");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dates, setDates] = useState<string[]>([]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load briefing.");
    } finally {
      setBusy(false);
    }
  }

  async function showBrief(targetDate = "today") {
    const result = await execute({ name: "memory_day_briefing", arguments: { operation: "brief", targetDate } });
    if (!result.artifact) throw new Error("The briefing could not be displayed.");
    onShow(result.artifact);
  }

  async function saveItem() {
    await execute(addItem(category, text.trim()));
    setText("");
    try {
      await showBrief();
    } catch {
      setMessage("Item saved. Select Current briefing to reload it.");
    }
  }

  async function showHistory() {
    const result = await execute({ name: "memory_day_briefing", arguments: { operation: "list_archives" } });
    const available = Array.isArray(result.dates) ? result.dates.filter((d): d is string => typeof d === "string") : [];
    setDates(available);
    if (result.artifact) onShow(result.artifact);
  }

  return (
    <form aria-label="Daily briefing" onSubmit={(event) => {
      event.preventDefault();
      if (text.trim() && !busy && !disabled) void run(saveItem);
    }}>
      <fieldset className="briefing-controls" disabled={busy || disabled}>
        <legend>Daily briefing</legend>
        <button type="button" onClick={() => void run(() => showBrief())}>Current briefing</button>
        <button type="button" onClick={() => void run(showHistory)}>History</button>
        {dates.length > 0 && <select aria-label="Archived day" value="" onChange={(e) => {
          const date = e.target.value;
          if (date) void run(() => showBrief(date));
        }}>
          <option value="">Archived day…</option>
          {dates.map(date => <option key={date}>{date}</option>)}
        </select>}
        <div className="briefing-entry">
          <select aria-label="Item type" value={category} onChange={e => setCategory(e.target.value as Category)}>
            {categories.map(label => <option key={label}>{label}</option>)}
          </select>
          <input aria-label="New item" placeholder="New item" value={text} onChange={e => setText(e.target.value)} />
          <button type="submit" disabled={!text.trim()}>Add to today</button>
        </div>
      </fieldset>
      {message && <small role="status">{message}</small>}
    </form>
  );
}
