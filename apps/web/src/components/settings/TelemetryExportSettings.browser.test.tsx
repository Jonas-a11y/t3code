import { render } from "../../../test/render";
import {
  DEFAULT_SERVER_SETTINGS,
  type ManagedPolicySummary,
  type ServerObservability,
} from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

const { state, updateSettings, checkOtlpEndpoint, checkOtlpEndpointCommand } = vi.hoisted(() => ({
  state: {
    observability: {} as typeof DEFAULT_SERVER_SETTINGS.observability,
    serverConfig: { environment: { capabilities: {} } } as {
      environment: { capabilities: { otlpEndpointCheck?: boolean } };
      observability?: ServerObservability;
      managedPolicy?: ManagedPolicySummary;
    },
  },
  updateSettings: vi.fn(async () => ({ _tag: "Success" as const, value: undefined })),
  checkOtlpEndpoint: vi.fn(async (_request: unknown) => ({
    _tag: "Success" as const,
    value: { _tag: "Accepted" as const, latencyMs: 12 },
  })),
  checkOtlpEndpointCommand: { permissionAtom: () => null },
}));

vi.mock(import("@effect/atom-react"), async (original) => ({
  ...(await original()),
  useAtomValue: (() => true) as never,
}));
vi.mock(import("../../state/use-atom-command"), async (original) => ({
  ...(await original()),
  useAtomCommand: ((command: unknown) =>
    command === "updateSettings"
      ? updateSettings
      : command === checkOtlpEndpointCommand
        ? checkOtlpEndpoint
        : vi.fn()) as never,
}));
vi.mock(import("../../state/server"), async (original) => {
  const actual = await original();
  return {
    ...actual,
    serverEnvironment: {
      ...actual.serverEnvironment,
      updateSettings: "updateSettings",
      checkOtlpEndpoint: checkOtlpEndpointCommand,
    } as unknown as typeof actual.serverEnvironment,
  };
});
vi.mock(import("./SettingsScopeContext"), async (original) => ({
  ...(await original()),
  useSettingsScope: (() => ({
    scope: { kind: "environment" },
    environment: {
      environmentId: "env",
      label: "MAC1",
      serverConfig: state.serverConfig,
    },
  })) as never,
}));
vi.mock(import("./useScopedSettings"), async (original) => ({
  ...(await original()),
  useScopedSettings: ((select: (settings: typeof state) => unknown) => select(state)) as never,
}));

import { StatBlock } from "./DiagnosticsSettings";
import { TelemetryExportSettings } from "./TelemetryExportSettings";

it("names diagnostics stat details buttons in the selected language", async () => {
  await using _screen = await render(
    <StatBlock label="Arbeitsspeicher" value="1 GB" tooltip="Gesamter Arbeitsspeicher" />,
    { locale: "de" },
  );

  await expect
    .element(page.getByRole("button", { name: /Arbeitsspeicher/ }))
    .toHaveAccessibleName("Details zu Arbeitsspeicher");
});

function setup() {
  updateSettings.mockClear();
  checkOtlpEndpoint.mockReset();
  state.serverConfig = { environment: { capabilities: {} } };
}

describe("TelemetryExportSettings", () => {
  it("shows the policy refusal instead of probing or editing saved endpoints", async () => {
    setup();
    state.observability = {
      ...DEFAULT_SERVER_SETTINGS.observability,
      otlpTracesUrl: "http://collector/v1/traces",
      otlpMetricsUrl: "http://collector/v1/metrics",
      otlpLogsUrl: "http://collector/v1/logs",
    };
    state.serverConfig = {
      environment: { capabilities: { otlpEndpointCheck: true } },
      managedPolicy: {
        organization: "Example Corp",
        lockedSettings: [],
        limits: { otlpExport: false },
      },
    };
    await using screen = await render(<TelemetryExportSettings />);

    await expect
      .element(
        screen.getByText("Example Corp's policy does not allow OTLP export.", { exact: false }),
      )
      .toBeInTheDocument();
    expect(screen.container.querySelector("input, form")).toBeNull();
    expect(checkOtlpEndpoint).not.toHaveBeenCalled();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("explains the OTLP export refusal in the selected language", async () => {
    setup();
    state.serverConfig = {
      environment: { capabilities: { otlpEndpointCheck: true } },
      managedPolicy: {
        organization: "Example Corp",
        lockedSettings: [],
        limits: { otlpExport: false },
      },
    };
    await using screen = await render(<TelemetryExportSettings />, { locale: "de" });

    await expect
      .element(
        screen.getByText("Die Richtlinie von Example Corp erlaubt keinen OTLP-Export.", {
          exact: false,
        }),
      )
      .toBeInTheDocument();
  });
});
