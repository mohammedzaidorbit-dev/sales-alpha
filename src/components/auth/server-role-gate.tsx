import * as React from "react";
import { Suspense } from "react";
import { checkServerPermission } from "@/lib/auth/server-guard";
import type { PermissionAction, Resource } from "@/lib/auth/permissions";
import { AccessDenied } from "@/components/auth/access-denied";
import { SkeletonTable } from "@/components/ui";

interface ServerRoleGateProps {
  action: PermissionAction;
  resource: Resource;
  section?: string;
  children: React.ReactNode;
}

async function ServerRoleGateInner({
  action,
  resource,
  section,
  children,
}: ServerRoleGateProps) {
  const { allowed, session } = await checkServerPermission(action, resource);

  if (!allowed) {
    return <AccessDenied role={session.role} section={section ?? resource} />;
  }

  return <>{children}</>;
}

export function ServerRoleGate(props: ServerRoleGateProps) {
  return (
    <Suspense fallback={<SkeletonTable rows={5} />}>
      <ServerRoleGateInner {...props} />
    </Suspense>
  );
}
