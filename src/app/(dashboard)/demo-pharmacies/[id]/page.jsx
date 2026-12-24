import { Protected } from "@/components/layout/Protected";
import { ONBOARDING_ROLES } from "@/lib/constants";
import { RecordDetails } from "@/components/record-details/RecordDetails";

export const metadata = { title: "Demo" };

export default function Page({ params }) {
  return (
    <Protected roles={ONBOARDING_ROLES}>
      <Demo params={params} />
    </Protected>
  );
}

async function Demo({ params }) {
  const { id } = await params;
  return <RecordDetails type="demo" id={id} />;
}
