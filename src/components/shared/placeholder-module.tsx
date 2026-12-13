import Link from "next/link";
import { adminPath } from "@/lib/constants";
import { ArrowLeft, Layers } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { PageHeader } from "@/components/shared/page-header";

interface PlaceholderModuleProps {
  title: string;
  description: string;
  modulePhase: string;
  plannedFeatures: string[];
  icon?: React.ReactNode;
}

export function PlaceholderModule({
  title,
  description,
  modulePhase,
  plannedFeatures,
  icon,
}: PlaceholderModuleProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={
          <Badge variant="primary" dot>
            {modulePhase}
          </Badge>
        }
        actions={
          <Link
            href={adminPath("/dashboard")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="pt-6">
            <EmptyState
              icon={icon ?? <Layers className="h-6 w-6" />}
              title={`${title} workspace is ready for implementation`}
              description="The route, navigation shell, and AlphaStock design system are configured. Database integration and interactive workflows will be connected in upcoming phases."
              action={
                <Link
                  href={adminPath("/pos")}
                  className="inline-flex h-9.5 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
                >
                  Open POS Preview
                </Link>
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Planned Capabilities</CardTitle>
            <CardDescription>
              Core features scoped for this AlphaStock module.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {plannedFeatures.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
