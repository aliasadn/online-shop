import { STATUS } from "../utils/format";

export default function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, tone: "info" };
  return <span className={`status status-${s.tone}`}>{s.label}</span>;
}
