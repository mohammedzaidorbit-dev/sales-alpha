"use client";

import * as React from "react";
import type { UserRole } from "@/types/database";

export interface WorkspaceSessionValue {
  userId: string;
  userName: string;
  userRole: UserRole;
  businessName: string;
  currency: string;
}

const WorkspaceSessionContext = React.createContext<WorkspaceSessionValue>({
  userId: "",
  userName: "",
  userRole: "cashier",
  businessName: "AlphaStock",
  currency: "INR",
});

export function WorkspaceSessionProvider({
  value,
  children,
}: {
  value: WorkspaceSessionValue;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceSessionContext.Provider value={value}>
      {children}
    </WorkspaceSessionContext.Provider>
  );
}

export function useWorkspaceSession(): WorkspaceSessionValue {
  return React.useContext(WorkspaceSessionContext);
}
