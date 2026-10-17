import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * A stand-in for the Web Audio API (jsdom has none): every node and parameter accepts
 * any call, so the real sound engine can run its whole graph
 */
const fakeNode = (): unknown =>
  new Proxy(function () {} as unknown as object, {
    get: (_target, key) => {
      if (key === "then") return undefined;
      if (key === "value") return 0;
      if (key === "duration") return 2;
      if (key === "state") return "running";
      if (key === "currentTime") return 0;
      if (key === "sampleRate") return 44100;
      if (key === "getChannelData") return () => new Float32Array(16);
      if (key === "resume" || key === "suspend" || key === "close")
        return () => Promise.resolve();
      return fakeNode();
    },
    set: () => true,
    apply: () => fakeNode(),
  });

class FakeAudioContext {
  constructor() {
    return fakeNode() as FakeAudioContext;
  }
}

const loadSound = async () => {
  vi.resetModules();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  return (await import("../utils/cosmos/sound")).cosmicSound;
};

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.documentElement.className = "";
});

describe("Sound of the universe", () => {
  it("remembers the mute choice and the volume, within limits", async () => {
    const sound = await loadSound();
    expect(sound.supported).toBe(true);
    sound.setMuted(true);
    expect(sound.isMuted()).toBe(true);
    expect(window.localStorage.getItem("einstein:sound-muted")).toBe("1");
    sound.setVolume(1.7);
    expect(sound.getVolume()).toBe(1);
    sound.setVolume(-1);
    expect(sound.getVolume()).toBe(0);
  });

  it("goes quiet while a documentary plays, effects included", async () => {
    const sound = await loadSound();
    sound.unlock();
    sound.setExternalAudio(true);
    expect(sound.isSilenced()).toBe(true);
    expect(() => sound.play("click")).not.toThrow();
    sound.setExternalAudio(false);
    expect(sound.isSilenced()).toBe(false);
  });

  it("switches music and effects without errors", async () => {
    const sound = await loadSound();
    sound.start();
    expect(() => {
      sound.setLandscape(true);
      sound.setFocus("galaxy");
      sound.setFocus("blackHole");
      sound.setFocus(null);
      sound.setLandscape(false);
      sound.setWarp(0.8);
      sound.setTurn(-0.5);
      for (const effect of [
        "select",
        "open",
        "close",
        "save",
        "zoomIn",
        "zoomOut",
        "focusIn",
        "focusOut",
        "enterUniverse",
        "exitUniverse",
        "home",
        "wave",
      ] as const)
        sound.play(effect);
    }).not.toThrow();
  });
});

describe("Sound control", () => {
  it("opens a panel with the volume and a mute switch", async () => {
    await loadSound();
    const { default: SoundControl } =
      await import("../components/SoundControl");
    const user = userEvent.setup();
    render(<SoundControl placement="corner" />);
    await user.click(
      screen.getByRole("button", { name: "Sound of the universe" }),
    );
    const slider = screen.getByRole("slider", { name: "Volume" });
    expect(slider).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Mute the sound of the universe" }),
    );
    expect(window.localStorage.getItem("einstein:sound-muted")).toBe("1");
  });
});

describe("Universe view", () => {
  it("hides the page and comes back", async () => {
    const { default: LandscapeToggle } =
      await import("../components/LandscapeToggle");
    const user = userEvent.setup();
    render(<LandscapeToggle placement="corner" />);
    await user.click(screen.getByRole("button", { name: "Universe view" }));
    expect(document.documentElement).toHaveClass("cosmos-landscape");
    await user.click(screen.getByRole("button", { name: "Back to the page" }));
    expect(document.documentElement).not.toHaveClass("cosmos-landscape");
  });

  it("puts the exploring hint away when the universe view opens", async () => {
    const { default: CosmosHint } = await import("../components/CosmosHint");
    const { COSMOS_LANDSCAPE_EVENT } = await import("../utils/cosmos/events");
    render(<CosmosHint />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(
        new CustomEvent(COSMOS_LANDSCAPE_EVENT, { detail: { active: true } }),
      );
    });
    await vi.waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
  });
});

describe("Offline", () => {
  it("shows the notice, then opens the offline page for the same address", async () => {
    vi.useFakeTimers();
    const replace = vi.fn();
    const realLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...realLocation,
        pathname: "/pt",
        search: "",
        hash: "",
        replace,
      },
    });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { default: ConnectionNotice } =
      await import("../components/ConnectionNotice");
    render(<ConnectionNotice />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No connection to the universe",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(replace).toHaveBeenCalledWith("/offline.html?from=%2Fpt");
    Object.defineProperty(window, "location", {
      configurable: true,
      value: realLocation,
    });
    vi.restoreAllMocks();
  });
});
