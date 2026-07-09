import { CreateStreamForm } from "@/components/create/CreateStreamForm";

export default function NewStreamPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Create a stream</h1>
      <p className="mt-2 text-sm text-muted">
        Set a recipient, an amount, and a schedule. Funds vest continuously and the recipient can withdraw
        whatever has accrued at any time.
      </p>
      <div className="mt-8">
        <CreateStreamForm />
      </div>
    </div>
  );
}
