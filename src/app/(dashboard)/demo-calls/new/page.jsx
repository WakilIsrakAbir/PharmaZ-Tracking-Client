import { Protected } from "@/components/layout/Protected";
import { NewDemoCallForm } from "@/components/demo-calls/DemoCallForm";
import { SUPPORT_ROLES } from "@/lib/constants";

export const metadata = { title: "Demo call" };

export default function Page() {
  return (
    <Protected roles={SUPPORT_ROLES}>
      <NewDemoCallForm />
    </Protected>
  );
}
