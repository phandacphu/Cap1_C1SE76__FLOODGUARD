interface InfraPanelProps {

  apiLatencyMs: number | null;
}


export function InfraPanel({ apiLatencyMs }: InfraPanelProps) {
  const online = apiLatencyMs !== null;

  return (
    <div>
      <div
        className={`flex items-center gap-3 rounded-xl border p-3 ${
          online ? "border-safe/30 bg-safe/10" : "border-sos/30 bg-sos/10"
        }`}
      >
        <span className={`h-3 w-3 rounded-full ${online ? "bg-safe" : "bg-sos"}`} />
        <div>
          <p className={`text-sm font-bold ${online ? "text-safe" : "text-sos"}`}>
            {online ? "Kết nối được với API" : "Không kết nối được với API"}
          </p>
          <p className="text-xs text-muted">
            {online ? `Thời gian phản hồi ${apiLatencyMs}ms` : "Chưa đo được thời gian phản hồi."}
          </p>
        </div>
      </div>
    </div>
  );
}
