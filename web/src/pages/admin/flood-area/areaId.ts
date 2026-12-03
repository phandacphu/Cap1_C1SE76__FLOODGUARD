
export function formatAreaId(id: string): string {
  if (id.length <= 10) return id;
  const compact = id.replace(/[^a-zA-Z0-9]/g, "");
  return `FZ-${compact.slice(-6).toUpperCase()}`;
}