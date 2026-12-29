import { describe, it, expect } from "bun:test";
import { sanitizeUrl } from "./security.js";

describe("sanitizeUrl", () => {
	it("should return the same URL for valid protocols", () => {
		expect(sanitizeUrl("https://google.com")).toBe("https://google.com");
		expect(sanitizeUrl("http://localhost:3000")).toBe("http://localhost:3000");
		expect(sanitizeUrl("/about")).toBe("/about");
		expect(sanitizeUrl("mailto:test@example.com")).toBe("mailto:test@example.com");
		expect(sanitizeUrl("tel:+123456789")).toBe("tel:+123456789");
		expect(sanitizeUrl("HTTPS://EXAMPLE.COM/path?a=1#frag")).toBe("HTTPS://EXAMPLE.COM/path?a=1#frag");
		expect(sanitizeUrl("https://content.linkedin.com/content/dam/x/jcr:content/img.png")).toBe("https://content.linkedin.com/content/dam/x/jcr:content/img.png");
		expect(sanitizeUrl("MAILTO:test@example.com?subject=Re:hi")).toBe("MAILTO:test@example.com?subject=Re:hi");
	});

	it("should allow relative paths, query strings, and fragments", () => {
		expect(sanitizeUrl("/")).toBe("/");
		expect(sanitizeUrl("/about")).toBe("/about");
		expect(sanitizeUrl("cv")).toBe("cv");
		expect(sanitizeUrl("./cv")).toBe("./cv");
		expect(sanitizeUrl("../about")).toBe("../about");
		expect(sanitizeUrl("./path:with:colon")).toBe("./path:with:colon");
		expect(sanitizeUrl("/path/jcr:content/img.png")).toBe("/path/jcr:content/img.png");
		expect(sanitizeUrl("docs/page:1")).toBe("docs/page:1");
		expect(sanitizeUrl("#section")).toBe("#section");
		expect(sanitizeUrl("#a:b")).toBe("#a:b");
		expect(sanitizeUrl("?page=2")).toBe("?page=2");
		expect(sanitizeUrl("?a=b:c")).toBe("?a=b:c");
	});

	it("should block non-allowlisted protocols", () => {
		expect(sanitizeUrl("file:///etc/passwd")).toBe("#");
		expect(sanitizeUrl("ftp://example.com/file")).toBe("#");
		expect(sanitizeUrl("filesystem:https://example.com/temporary/file")).toBe("#");
		expect(sanitizeUrl("about:blank")).toBe("#");
		expect(sanitizeUrl("chrome://settings")).toBe("#");
		expect(sanitizeUrl("custom+scheme:payload")).toBe("#");
		expect(sanitizeUrl("sms:+123456789")).toBe("#");
		expect(sanitizeUrl(":alert(1)")).toBe("#");
	});

	it("should block protocol-relative and backslash-prefixed URLs", () => {
		expect(sanitizeUrl("//evil.com")).toBe("#");
		expect(sanitizeUrl("///evil.com")).toBe("#");
		expect(sanitizeUrl("/\\evil.com")).toBe("#");
		expect(sanitizeUrl("\\/evil.com")).toBe("#");
		expect(sanitizeUrl("\\\\evil.com")).toBe("#");
		expect(sanitizeUrl("\\evil.com")).toBe("#");
		expect(sanitizeUrl("/ /evil.com")).toBe("#");
		expect(sanitizeUrl("/\t/evil.com")).toBe("#");
		expect(sanitizeUrl("%2f%2fevil.com")).toBe("#");
		expect(sanitizeUrl("&#x2f;&#x2f;evil.com")).toBe("#");
	});

	it("should block malformed or whitespace-obfuscated allowlisted protocols", () => {
		expect(sanitizeUrl("https:javascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("http:alert(1)")).toBe("#");
		expect(sanitizeUrl("https://")).toBe("#");
		expect(sanitizeUrl("h t t p s : //google.com")).toBe("#");
		expect(sanitizeUrl("m a i l t o : test@example.com")).toBe("#");
		expect(sanitizeUrl("https&col\x00on;//example.com")).toBe("#");
	});

	it("should return # for blocked protocols", () => {
		expect(sanitizeUrl("javascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("data:text/html,<html>")).toBe("#");
		expect(sanitizeUrl("vbscript:msgbox('hello')")).toBe("#");
		expect(sanitizeUrl("blob:https://example.com/uuid")).toBe("#");
	});

	it("should handle blocked protocols with leading/trailing whitespace", () => {
		expect(sanitizeUrl("  javascript:alert(1)  ")).toBe("#");
		expect(sanitizeUrl("\tjavascript:alert(1)\n")).toBe("#");
	});

	it("should be case-insensitive for blocked protocols", () => {
		expect(sanitizeUrl("JAVASCRIPT:alert(1)")).toBe("#");
		expect(sanitizeUrl("JavaScripT:alert(1)")).toBe("#");
		expect(sanitizeUrl("DATA:text/html,<html>")).toBe("#");
		expect(sanitizeUrl("VBSCRIPT:msgbox('hello')")).toBe("#");
		expect(sanitizeUrl("BLOB:https://example.com/uuid")).toBe("#");
	});

	it("should block obfuscated protocols", () => {
		expect(sanitizeUrl("javascript&colon;alert(1)")).toBe("#");
		expect(sanitizeUrl("j a v a s c r i p t : alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript\x00:alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript\r\n:alert(1)")).toBe("#");
		expect(sanitizeUrl("data\t:text/html,<html>")).toBe("#");
		expect(sanitizeUrl("javascript&col\x00on;alert(1)")).toBe("#");
	});

	it("should block obfuscated protocols with HTML entities", () => {
		expect(sanitizeUrl("&#x6A;avascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#58;alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#00058;alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#x3A;alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#x0003A;alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&colon;alert(1)")).toBe("#");
		expect(sanitizeUrl("j&#x09;avascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&tab;:alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&newline;:alert(1)")).toBe("#");
		// Missing trailing semicolon
		expect(sanitizeUrl("&#x6Aavascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("&#106avascript:alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#58alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&#x3A/alert(1)")).toBe("#");
		expect(sanitizeUrl("javascript&colonalert(1)")).toBe("#");
	});

	it("should return # for non-string inputs", () => {
		expect(sanitizeUrl(null)).toBe("#");
		expect(sanitizeUrl(undefined)).toBe("#");
		expect(sanitizeUrl(123)).toBe("#");
		expect(sanitizeUrl({})).toBe("#");
		expect(sanitizeUrl([])).toBe("#");
		expect(sanitizeUrl(true)).toBe("#");
	});

	it("should return # for empty or only control character strings", () => {
		expect(sanitizeUrl("")).toBe("#");
		expect(sanitizeUrl("   ")).toBe("#");
		expect(sanitizeUrl("\x00\x01\x02")).toBe("#");
	});

	it("should block URL encoded obfuscated protocols", () => {
		expect(sanitizeUrl("%6a%61%76%61%73%63%72%69%70%74%3a%61%6c%65%72%74%28%31%29")).toBe("#");
		expect(sanitizeUrl("javascript%3Aalert(1)")).toBe("#");
		expect(sanitizeUrl("javascript%253Aalert(1)")).toBe("#");
	});
});
