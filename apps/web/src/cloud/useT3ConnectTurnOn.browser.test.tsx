import { render } from "../../test/render";
import type { EnvironmentId, ManagedPolicySummary } from "@t3tools/contracts";
import { expect, it, vi } from "vite-plus/test";

import { useT3ConnectTurnOn } from "./useT3ConnectTurnOn";

const policy: ManagedPolicySummary = {
  organization: "Example Corp",
  lockedSettings: [],
  limits: { connect: false },
};

vi.mock(import("../state/managedPolicy"), async (original) => ({
  ...(await original()),
  useManagedPolicy: (() => policy) as never,
}));
vi.mock(import("../state/session"), async (original) => ({
  ...(await original()),
  useEnvironmentScope: (() => true) as never,
  useEnvironmentCanConfigureRelay: (() => true) as never,
}));
vi.mock(import("./cloudLinkState"), async (original) => ({
  ...(await original()),
  useCloudLinkState: (() => ({ data: undefined })) as never,
}));

function Probe() {
  const turnOn = useT3ConnectTurnOn("env" as EnvironmentId);
  return <p>{turnOn.kind === "policy" ? turnOn.reason : turnOn.kind}</p>;
}

// The fork baseline turns Connect off, so every user without an admin policy sees this refusal.
it("explains the Connect policy refusal in the selected language", async () => {
  await using screen = await render(<Probe />, { locale: "de" });

  await expect
    .element(screen.getByText("Die Richtlinie von Example Corp erlaubt T3 Connect nicht."))
    .toBeInTheDocument();
});
