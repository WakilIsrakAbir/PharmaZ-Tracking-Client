import { Protected } from "@/components/layout/Protected";
import { DemoCallLog } from "@/components/demo-calls/DemoCallLog";
import { SUPPORT_ROLES } from "@/lib/constants";

export const metadata = { title: "Demo log" };

export default function Page() {
  return (
    <Protected roles={SUPPORT_ROLES}>
      <DemoCallLog />
    </Protected>
  );
}
