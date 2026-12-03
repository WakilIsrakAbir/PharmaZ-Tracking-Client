import { Protected } from "@/components/layout/Protected";
import { DemoCallDetails } from "@/components/demo-calls/DemoCallDetails";
import { SUPPORT_ROLES } from "@/lib/constants";

export const metadata = { title: "Demo call" };

export default function Page({ params }) {
  return (
    <Protected roles={SUPPORT_ROLES}>
      <DemoCall params={params} />
    </Protected>
  );
}

async function DemoCall({ params }) {
  const { id } = await params;
  return <DemoCallDetails id={id} />;
}
