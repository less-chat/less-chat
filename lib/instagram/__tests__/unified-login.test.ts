import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exchangeCode, exchangeForLongLivedToken, authorizeUrl } from "../oauth";
import { getMe, getMedia, subscribeWebhooks } from "../client";

const CONFIG_ID = "1234567890";

beforeEach(() => {
  process.env.INSTAGRAM_APP_ID = "app-id";
  process.env.INSTAGRAM_APP_SECRET = "app-secret";
  process.env.APP_URL = "https://lesschat.example.com";
  delete process.env.META_LOGIN_CONFIG_ID;
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.META_LOGIN_CONFIG_ID;
});

/** Stubs fetch with one JSON response per call and records the URLs asked for. */
function stubFetch(...responses: unknown[]) {
  const urls: string[] = [];
  const queue = [...responses];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: URL | string) => {
      urls.push(String(input));
      return new Response(JSON.stringify(queue.shift() ?? {}), { status: 200 });
    }),
  );
  return urls;
}

describe("authorizeUrl", () => {
  it("uses Instagram Login when no configuration id is set", () => {
    const url = new URL(authorizeUrl("state-1"));
    expect(url.origin).toBe("https://www.instagram.com");
    expect(url.searchParams.get("scope")).toContain("instagram_business_basic");
    expect(url.searchParams.get("config_id")).toBeNull();
  });

  it("uses the Facebook dialog with config_id and no scope on Unified login", () => {
    process.env.META_LOGIN_CONFIG_ID = CONFIG_ID;
    const url = new URL(authorizeUrl("state-1"));
    expect(url.origin).toBe("https://www.facebook.com");
    expect(url.pathname).toMatch(/\/dialog\/oauth$/);
    expect(url.searchParams.get("config_id")).toBe(CONFIG_ID);
    expect(url.searchParams.get("client_id")).toBe("app-id");
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://lesschat.example.com/api/auth/instagram/callback",
    );
    expect(url.searchParams.get("state")).toBe("state-1");
    expect(url.searchParams.get("scope")).toBeNull();
  });

  it("ignores a configuration id that is only whitespace", () => {
    process.env.META_LOGIN_CONFIG_ID = "  ";
    expect(new URL(authorizeUrl("s")).origin).toBe("https://www.instagram.com");
  });
});

describe("Unified login token", () => {
  beforeEach(() => {
    process.env.META_LOGIN_CONFIG_ID = CONFIG_ID;
  });

  it("exchanges the code on graph.facebook.com", async () => {
    const urls = stubFetch({ access_token: "sys-token" });
    const token = await exchangeCode("the-code#_");
    expect(token.access_token).toBe("sys-token");

    const url = new URL(urls[0]);
    expect(url.host).toBe("graph.facebook.com");
    expect(url.pathname).toMatch(/\/oauth\/access_token$/);
    expect(url.searchParams.get("code")).toBe("the-code");
    expect(url.searchParams.get("client_secret")).toBe("app-secret");
  });

  it("throws when Meta returns no token", async () => {
    stubFetch({ error: { message: "Invalid verification code" } });
    await expect(exchangeCode("bad")).rejects.toThrow("Invalid verification code");
  });

  it("keeps the token as is with a far-future expiry, without calling Meta", async () => {
    const urls = stubFetch();
    const long = await exchangeForLongLivedToken("sys-token");
    expect(long.access_token).toBe("sys-token");
    expect(long.expires_in).toBeGreaterThan(50 * 365 * 24 * 60 * 60);
    expect(urls).toHaveLength(0);
  });
});

describe("Unified login account calls", () => {
  beforeEach(() => {
    process.env.META_LOGIN_CONFIG_ID = CONFIG_ID;
  });

  it("finds the account among the assigned Instagram accounts", async () => {
    const urls = stubFetch(
      { data: [{ id: "17841400000000000", username: "example_creator" }] },
      { profile_picture_url: "https://cdn.example.com/p.jpg" },
    );
    const me = await getMe("sys-token");
    expect(me).toEqual({
      user_id: "17841400000000000",
      username: "example_creator",
      profile_picture_url: "https://cdn.example.com/p.jpg",
    });
    expect(new URL(urls[0]).pathname).toMatch(/\/me\/assigned_instagram_accounts$/);
    expect(new URL(urls[0]).host).toBe("graph.facebook.com");
  });

  it("says what to do when no Instagram account was ticked", async () => {
    stubFetch({ data: [] });
    await expect(getMe("sys-token")).rejects.toThrow(/tick your Instagram account/);
  });

  it("still logs in when the profile picture lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const responses = [
      new Response(JSON.stringify({ data: [{ id: "1", username: "u" }] }), { status: 200 }),
      new Response(JSON.stringify({ error: { message: "nope" } }), { status: 400 }),
    ];
    vi.stubGlobal("fetch", vi.fn(async () => responses.shift()!));
    const me = await getMe("sys-token");
    expect(me.user_id).toBe("1");
    expect(me.profile_picture_url).toBeUndefined();
  });

  it("names the account by id instead of /me", async () => {
    const urls = stubFetch({ data: [] }, { success: true });
    await getMedia("sys-token", "178414");
    await subscribeWebhooks("sys-token", "178414");
    expect(new URL(urls[0]).pathname).toMatch(/\/178414\/media$/);
    expect(new URL(urls[1]).pathname).toMatch(/\/178414\/subscribed_apps$/);
  });
});

describe("Instagram Login account calls", () => {
  it("keep using graph.instagram.com and /me", async () => {
    const urls = stubFetch({ data: [] });
    await getMedia("ig-token", "178414");
    const url = new URL(urls[0]);
    expect(url.host).toBe("graph.instagram.com");
    expect(url.pathname).toMatch(/\/me\/media$/);
  });
});
