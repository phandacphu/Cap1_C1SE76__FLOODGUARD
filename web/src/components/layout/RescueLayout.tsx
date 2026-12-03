import type { ReactNode } from "react";
import { AppShell } from "./AppShell";
import { RescueHeader } from "./RescueHeader";
import { RESCUE_NAV } from "./navConfig";

interface RescueLayoutProps {
  loading: boolean;
  onRefresh: () => void;
  updatedAt: Date | null;

  waitingCount?: number;
  syncHint?: string;
  children: ReactNode;
}


export function RescueLayout({
  loading,
  onRefresh,
  updatedAt,
  waitingCount,
  syncHint,
  children,
}: RescueLayoutProps) {
  return (
    <AppShell
      nav={RESCUE_NAV}
      brandSub="Nhân viên cứu hộ"
      roleLabel="NHÂN VIÊN CỨU HỘ"
      accent="safe"
      badges={waitingCount === undefined ? undefined : { "/rescue/sos": waitingCount }}
      header={
        <RescueHeader
          loading={loading}
          onRefresh={onRefresh}
          updatedAt={updatedAt}
          waitingCount={waitingCount}
          syncHint={syncHint}
        />
      }
    >
      {children}
    </AppShell>
  );
}
