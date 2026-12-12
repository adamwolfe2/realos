import { describe, expect, it } from "vitest";
import { NEEDS, parseAnswer, recommend } from "../app/(platform)/start/recommend";

describe("/start chooser", () => {
  it("recommends nothing until the first question is answered", () => {
    expect(recommend({})).toBeNull();
    expect(recommend({ role: "manage", size: "many" })).toBeNull();
  });

  it("opens with the door the visitor asked for", () => {
    expect(recommend({ need: "proof" })?.path[0]).toBe("proof");
    expect(recommend({ need: "leads" })?.path[0]).toBe("leads");
    expect(recommend({ need: "owners", role: "manage" })?.path[0]).toBe("owners");
  });

  it("keeps the management-company door out of an owner-operator's path", () => {
    expect(recommend({ need: "leads", role: "own" })?.path).toEqual(["leads", "proof"]);
    expect(recommend({ need: "proof" })?.path).toEqual(["proof", "leads"]);
  });

  it("adds the management-company door last for people who manage for owners", () => {
    expect(recommend({ need: "proof", role: "manage" })?.path).toEqual(["proof", "leads", "owners"]);
    expect(recommend({ need: "leads", role: "both" })?.path).toEqual(["leads", "proof", "owners"]);
  });

  it("sends an owner-operator who asked for new owners to the free audit instead", () => {
    const rec = recommend({ need: "owners", role: "own" });
    expect(rec?.redirected).toBe(true);
    expect(rec?.path).toEqual(["proof", "leads"]);
  });

  it("routes five or more properties to a demo, everyone else to self-serve", () => {
    expect(recommend({ need: "proof", size: "many" })?.entry).toBe("demo");
    expect(recommend({ need: "proof", size: "few" })?.entry).toBe("self-serve");
    expect(recommend({ need: "proof" })?.entry).toBe("self-serve");
  });

  it("rejects query values that are not a known answer", () => {
    expect(parseAnswer("leads", NEEDS)).toBe("leads");
    expect(parseAnswer("<script>", NEEDS)).toBeUndefined();
    expect(parseAnswer(["leads", "proof"], NEEDS)).toBeUndefined();
    expect(parseAnswer(undefined, NEEDS)).toBeUndefined();
  });
});
