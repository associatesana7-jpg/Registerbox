import { useLocalSearchParams } from "expo-router";
import { lazy, Suspense, useSyncExternalStore } from "react";
import PdfWorkspace from "@/components/website/pdf-workspace.web";
import { isAdvancedPdfAction } from "@/lib/pdf-tool-content";
const PdfAdvanced = lazy(() => import("@/components/website/pdf-advanced.web"));
const subscribe = () => () => {};
export default function Page() {
  const { tool } = useLocalSearchParams<{ tool?: string }>();
  // Static export has no query string. Hydrate its default view before applying
  // the browser's chosen workflow so headings and controls match the HTML.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const initialTool = hydrated ? tool : undefined;
  if (initialTool === "split" || isAdvancedPdfAction(initialTool))
    return (
      <Suspense
        fallback={
          <div role="status" style={{ padding: 32 }}>
            Loading PDF tools…
          </div>
        }
      >
        <PdfAdvanced key={initialTool} initialTool={initialTool} />
      </Suspense>
    );
  return (
    <PdfWorkspace key={initialTool || "organise"} initialTool={initialTool} />
  );
}
