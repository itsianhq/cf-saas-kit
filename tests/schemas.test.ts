import { describe, expect, it } from "vitest"
import { getPlan, plans } from "@/config/plans"
import { redirectPath } from "@/lib/schemas"

describe("redirectPath", () => {
  it("accepts paths on this site", () => {
    expect(redirectPath.parse("/invite/abc?x=1")).toBe("/invite/abc?x=1")
  })

  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "javascript:alert(1)",
    "",
  ])("drops %j", (value) => expect(redirectPath.parse(value)).toBeUndefined())
})

describe("plans", () => {
  it("falls back to free for anything unknown", () => {
    expect(getPlan("enterprise-2019").id).toBe("free")
    expect(getPlan(null).id).toBe("free")
  })

  it("never shares a lookup key between prices", () => {
    const keys = plans.flatMap((plan) => Object.values(plan.lookupKeys ?? {}))
    expect(new Set(keys).size).toBe(keys.length)
  })
})
