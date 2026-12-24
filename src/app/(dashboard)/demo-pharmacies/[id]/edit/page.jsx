import { Protected } from "@/components/layout/Protected";
import { ONBOARDING_ROLES } from "@/lib/constants";
import { EditRecordForm } from "@/components/record-form/RecordForm";

export const metadata = { title: "Edit demo" };

export default function Page({ params }) {
  return (
    <Protected roles={ONBOARDING_ROLES}>
      <Demo params={params} />
    </Protected>
  );
}

async function Demo({ params }) {
  const { id } = await params;
  return <EditRecordForm type="demo" id={id} />;
}
