import { Protected } from "@/components/layout/Protected";
import { EditDemoCallForm } from "@/components/demo-calls/DemoCallForm";
import { SUPPORT_ROLES } from "@/lib/constants";

export const metadata = { title: "Edit demo call" };

export default function Page({ params }) {
  return (
    <Protected roles={SUPPORT_ROLES}>
      <EditDemoCall params={params} />
    </Protected>
  );
}

async function EditDemoCall({ params }) {
  const { id } = await params;
  return <EditDemoCallForm id={id} />;
}
