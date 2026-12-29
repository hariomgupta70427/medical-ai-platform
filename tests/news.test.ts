import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getNews, NEWS_SOURCES, getNewsSource, parseFeed, safeLink, toPlainText } from "@/lib/news";

const source = NEWS_SOURCES[0]!;

describe("news sources", () => {
  it("has unique ids and plain https feed urls", () => {
    const ids = new Set<string>();
    for (const item of NEWS_SOURCES) {
      assert.ok(!ids.has(item.id), `duplicate source id ${item.id}`);
      ids.add(item.id);
      assert.ok(item.url.startsWith("https://"), item.url);
      assert.ok(item.homepage.startsWith("https://"), item.homepage);
      assert.ok(item.publisher.length > 2, item.id);
      assert.ok(item.take > 0 && item.take <= 20, `${item.id} take=${item.take}`);
    }
  });
  it("looks a source up by id", () => {
    assert.equal(getNewsSource(source.id)?.name, source.name);
    assert.equal(getNewsSource("nope"), null);
  });
});

describe("toPlainText", () => {
  it("strips markup rather than rendering it", () => {
    assert.equal(toPlainText("<p>Hello <b>world</b></p>"), "Hello world");
  });
  it("drops script and style bodies", () => {
    assert.equal(toPlainText("a<script>alert(1)</script>b"), "a b");
    assert.equal(toPlainText("a<style>.x{color:red}</style>b"), "a b");
  });
  it("strips a tag that only appears after entity decoding", () => {
    // A feed that double-encodes would otherwise hand a live tag to React's
    // text node; the second strip is what stops that becoming markup if this
    // value is ever passed somewhere less safe.
    const out = toPlainText("&lt;img src=x onerror=alert(1)&gt;caption");
    assert.ok(!out.includes("<"), out);
    assert.ok(!out.includes("onerror"), out);
    assert.match(out, /caption/);
  });
  it("unwraps CDATA and decodes entities once", () => {
    assert.equal(toPlainText("<![CDATA[Fever &amp; cough]]>"), "Fever & cough");
    assert.equal(toPlainText("Caf&#233; study"), "Café study");
    assert.equal(toPlainText("&quot;Dry Silver Pomfret&quot;"), '"Dry Silver Pomfret"');
  });
  it("collapses whitespace and respects the cap", () => {
    assert.equal(toPlainText("a\n\n   b\t c"), "a b c");
    assert.equal(toPlainText("x".repeat(900), 50).length, 50);
  });
});

describe("safeLink", () => {
  it("accepts ordinary web links", () => {
    assert.equal(safeLink("https://www.who.int/news/item/x"), "https://www.who.int/news/item/x");
    assert.ok(safeLink("http://example.com/a"));
  });
  it("rejects anything that is not http(s)", () => {
    for (const bad of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "vbscript:msgbox",
      "",
      "   ",
      "not a url",
      "https://localhost/x",
    ]) {
      assert.equal(safeLink(bad), null, bad);
    }
  });
});

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>Example feed</title>
  <item>
    <title><![CDATA[Statins &amp; young adults]]></title>
    <link>https://example.com/a</link>
    <description><![CDATA[<p>A study of <b>20,000</b> adults.</p>]]></description>
    <pubDate>Mon, 22 Dec 2026 09:00:00 GMT</pubDate>
  </item>
  <item>
    <title>No link here</title>
    <description>orphan</description>
  </item>
  <item>
    <title>Hostile link</title>
    <link>javascript:alert(1)</link>
  </item>
  <item>
    <title>Duplicate</title>
    <link>https://example.com/a</link>
  </item>
  <item>
    <title>Clock problem</title>
    <link>https://example.com/b</link>
    <pubDate>Tue, 01 Jan 2199 00:00:00 GMT</pubDate>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>Atom headline</title>
    <link rel="alternate" href="https://example.org/entry-1"/>
    <summary>Short summary.</summary>
    <updated>2026-12-20T10:00:00Z</updated>
  </entry>
</feed>`;

describe("parseFeed", () => {
  const items = parseFeed(RSS, source);

  it("keeps only items with a title and a usable link", () => {
    assert.deepEqual(
      items.map((i) => i.title),
      ["Statins & young adults", "Clock problem"]
    );
  });

  it("strips markup from the summary", () => {
    assert.equal(items[0]!.summary, "A study of 20,000 adults.");
  });

  it("stamps the source on every item", () => {
    for (const item of items) {
      assert.equal(item.sourceId, source.id);
      assert.equal(item.publisher, source.publisher);
      assert.equal(item.category, source.category);
      assert.match(item.id, /^[a-f0-9]{16}$/);
    }
  });

  it("gives the same link the same id, and different links different ids", () => {
    const again = parseFeed(RSS, source);
    assert.equal(items[0]!.id, again[0]!.id);
    assert.notEqual(items[0]!.id, items[1]!.id);
  });

  it("ignores a publication date the feed got wrong", () => {
    assert.equal(items[0]!.publishedAt, "2026-12-22T09:00:00.000Z");
    assert.equal(items[1]!.publishedAt, null);
  });

  it("reads Atom entries, where the link is an attribute", () => {
    const atom = parseFeed(ATOM, source);
    assert.equal(atom.length, 1);
    assert.equal(atom[0]!.url, "https://example.org/entry-1");
    assert.equal(atom[0]!.summary, "Short summary.");
    assert.equal(atom[0]!.publishedAt, "2026-12-20T10:00:00.000Z");
  });

  it("returns nothing for junk instead of throwing", () => {
    for (const junk of ["", "<rss>", "not xml at all", "<item><title>no close"]) {
      assert.doesNotThrow(() => parseFeed(junk, source));
    }
  });

  it("never returns more than the source's own cap", () => {
    const many = `<rss><channel>${Array.from(
      { length: 60 },
      (_, i) => `<item><title>T${i}</title><link>https://example.com/${i}</link></item>`
    ).join("")}</channel></rss>`;
    assert.equal(parseFeed(many, { ...source, take: 5 }).length, 5);
  });
});

describe("getNews", () => {
  it("drops a story two different feeds both syndicate under the same link", async () => {
    // A real recall notice is routinely carried verbatim by both the agency
    // that issued it and a newsroom that mirrors it — same URL, same id —
    // which once reached the page as two list items sharing one React key.
    const sharedLink = "https://example.com/shared-recall";
    const feedFor = (sourceName: string) =>
      `<rss><channel><item><title>${sourceName} copy</title><link>${sharedLink}</link></item></channel></rss>`;

    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      const source = NEWS_SOURCES.find((s) => s.url === url);
      const body = source ? feedFor(source.id) : "<rss><channel></channel></rss>";
      return new Response(body, { status: 200, headers: { "content-type": "application/xml" } });
    }) as typeof fetch;

    try {
      const { items, okSources } = await getNews("all", 200);
      const ids = items.map((i) => i.id);
      assert.equal(new Set(ids).size, ids.length, "every item id must be unique");
      // Every configured source answered with its own (duplicate) story, so
      // this only proves something if more than one source was actually hit.
      assert.ok(okSources.length > 1, "expected more than one source to answer");
      assert.equal(items.filter((i) => i.url === sharedLink).length, 1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
