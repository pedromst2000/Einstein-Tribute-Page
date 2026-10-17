import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GraphicsSettings from "../components/GraphicsSettings";
import {
  DEFAULT_SETTINGS,
  PRESET_OPTIONS,
  autoPreset,
  currentOptions,
  loadSettings,
  profileFor,
  quality,
} from "../utils/cosmos/quality";

const STORAGE_KEY = "einstein:graphics";

beforeEach(() => {
  window.localStorage.clear();
  quality.reset();
});
afterEach(() => quality.reset());

const openDialog = async (placement: "corner" | "compact" = "corner") => {
  const user = userEvent.setup();
  render(<GraphicsSettings placement={placement} />);
  await user.click(screen.getByRole("button", { name: "Graphics settings" }));
  const dialog = screen.getByRole("dialog", { name: "Graphics settings" });
  const presets = within(dialog).getByRole("radiogroup", { name: "Preset" });
  return { user, dialog, presets };
};

describe("Graphics quality settings", () => {
  it("starts on the automatic preset, chosen from the device", () => {
    expect(quality.get()).toEqual(DEFAULT_SETTINGS);
    expect(currentOptions()).toEqual(PRESET_OPTIONS[autoPreset()]);
  });

  it("remembers saved settings and turns the glass blur off", () => {
    quality.save({ ...DEFAULT_SETTINGS, preset: "low", ...PRESET_OPTIONS.low });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toMatchObject(
      { preset: "low", universe: "low", motion: "off", glass: false },
    );
    expect(document.documentElement).toHaveClass("no-glass");

    quality.save({
      ...DEFAULT_SETTINGS,
      preset: "high",
      ...PRESET_OPTIONS.high,
    });
    expect(document.documentElement).not.toHaveClass("no-glass");
  });

  it("notifies subscribers and goes back to the defaults", () => {
    let calls = 0;
    const unsubscribe = quality.subscribe(() => {
      calls += 1;
    });
    quality.save({ ...DEFAULT_SETTINGS, preset: "custom", effects: "off" });
    quality.reset();
    unsubscribe();
    expect(calls).toBe(2);
    expect(quality.get()).toEqual(DEFAULT_SETTINGS);
  });

  it("orders the levels from the richest to the lightest", () => {
    const high = profileFor(PRESET_OPTIONS.high);
    const balanced = profileFor(PRESET_OPTIONS.balanced);
    const low = profileFor(PRESET_OPTIONS.low);
    expect(high.density).toBeGreaterThan(balanced.density);
    expect(balanced.density).toBeGreaterThan(low.density);
    expect(high.blackHoleSteps).toBeGreaterThan(low.blackHoleSteps);
    expect(high.meteorTrail).toBeGreaterThan(low.meteorTrail);
    // 0 = no limit (the display's own rate)
    expect(high.maxFps).toBe(0);
    expect(low.maxFps).toBeLessThan(balanced.maxFps);
    expect(low.effects).toBe("off");
    // The low level freezes the universe and pixelates it, like a retro game
    expect(low).toMatchObject({ still: true, pixelated: true });
    expect(high).toMatchObject({ still: false, pixelated: false });
  });

  it("survives corrupted, unknown or old saved values", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ preset: "ultra", motion: "wild" }),
    );
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    // Saved by the first version of the settings (preset + lighter interface only)
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ preset: "high", lightInterface: true, showFps: true }),
    );
    expect(loadSettings()).toMatchObject({
      preset: "high",
      universe: "high",
      glass: false,
      showFps: true,
    });
  });
});

describe("Graphics settings dialog", () => {
  it("applies a preset to every option, then saves", async () => {
    const { user, dialog, presets } = await openDialog();
    await user.click(within(presets).getByRole("radio", { name: /^low/i }));
    // The preset sets the options below it
    const effects = within(dialog).getByRole("radiogroup", {
      name: "Sky effects",
    });
    expect(within(effects).getByRole("radio", { name: "Off" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(quality.get()).toMatchObject({
      preset: "low",
      ...PRESET_OPTIONS.low,
    });
    expect(
      await within(dialog).findByText("Settings saved"),
    ).toBeInTheDocument();
  });

  it("becomes custom when one option is changed", async () => {
    const { user, dialog } = await openDialog();
    const motion = within(dialog).getByRole("radiogroup", {
      name: "Page animations",
    });
    await user.click(within(motion).getByRole("radio", { name: "Off" }));
    expect(within(dialog).getByText("Custom")).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("switch", { name: /show frame rate/i }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(quality.get()).toMatchObject({
      preset: "custom",
      motion: "off",
      showFps: true,
    });
  });

  it("restores the defaults", async () => {
    quality.save({ ...DEFAULT_SETTINGS, preset: "custom", glass: false });
    const { user, dialog } = await openDialog("compact");
    await user.click(
      within(dialog).getByRole("button", { name: "Restore defaults" }),
    );
    expect(quality.get()).toEqual(DEFAULT_SETTINGS);
    expect(
      await within(dialog).findByText("Defaults restored"),
    ).toBeInTheDocument();
  });

  it("closes with Escape without saving the draft", async () => {
    const { user, presets } = await openDialog();
    await user.click(within(presets).getByRole("radio", { name: /^high/i }));
    await user.keyboard("{Escape}");
    // Gone once its exit animation ends
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Graphics settings" }),
      ).not.toBeInTheDocument(),
    );
    expect(quality.get().preset).toBe("auto");
  });
});
