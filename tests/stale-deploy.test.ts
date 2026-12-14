import { describe, expect, it } from "vitest";
import { isStaleDeployError } from "@/lib/stale-deploy-rules";

describe("stale deploy errors", () => {
  it("spots a page opened before a deploy", () => {
    expect(isStaleDeployError(new Error('Failed to find Server Action "7026". This request might be from an older or newer deployment.'))).toBe(true);
    expect(isStaleDeployError(new Error("An unexpected response was received from the server."))).toBe(true);
    expect(isStaleDeployError({ name: "ChunkLoadError", message: "Loading chunk 123 failed." })).toBe(true);
  });
  it("leaves other errors alone", () => {
    expect(isStaleDeployError(new Error("Not allowed"))).toBe(false);
    expect(isStaleDeployError(null)).toBe(false);
  });
});
