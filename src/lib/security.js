const CONTROL_CHARS_REGEX = /[\x00-\x1F\x7F-\x9F]/g;
const WHITESPACE_REGEX = /\s+/g;
const COLON_ENTITY_REGEX = /&colon;/g;
const ALLOWED_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);
const SCHEME_PREFIX_REGEX = /^([^/?#:]*):/;


const urlCache = new Map();
const MAX_CACHE_SIZE = 1000;

export function sanitizeUrl(url) {
	if (typeof url !== "string") {
		return "#";
	}
	if (urlCache.has(url)) {
		return urlCache.get(url);
	}


	// URL decode to handle obfuscated protocols like %6a%61%76%61%73%63%72%69%70%74%3a
	// Try decoding repeatedly to handle double-encoding (e.g. %253A -> %3A -> :)
	let urlDecodedUrl = url;
	let prevUrl;
	do {
		prevUrl = urlDecodedUrl;
		try {
			urlDecodedUrl = decodeURIComponent(urlDecodedUrl);
		} catch (e) {
			// Ignore invalid URL encoding, stick with the last valid decoded string
			break;
		}
	} while (urlDecodedUrl !== prevUrl);

	// Decode HTML entities before sanitizing
	let decodedUrl = urlDecodedUrl
		.replace(/&#(\d+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
		.replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
		.replace(/&colon;?/gi, ":")
		.replace(/&tab;?/gi, "\t")
		.replace(/&newline;?/gi, "\n");

	// Remove control characters and any characters that browsers may ignore
	// but could be used for obfuscation (e.g. \x00-\x1F, \x7F-\x9F)
	const sanitized = decodedUrl.replace(CONTROL_CHARS_REGEX, "").trim();

	if (!sanitized) {
		return "#";
	}

	// Remove internal whitespace and check for common obfuscation like &colon;
	const lowerUrl = sanitized
		.toLowerCase()
		.replace(WHITESPACE_REGEX, "")
		.replace(COLON_ENTITY_REGEX, ":");

	// Reject protocol-relative URLs (e.g. //evil.com, /\evil.com) and backslash-prefixed paths
	if (
		lowerUrl.startsWith("//") ||
		lowerUrl.startsWith("/\\") ||
		lowerUrl.startsWith("\\")
	) {
		return "#";
	}

	// If a scheme is present (a colon before any '/', '?', or '#'), enforce the protocol allowlist
	const schemeMatch = lowerUrl.match(SCHEME_PREFIX_REGEX);
	if (schemeMatch) {
		const protocol = `${schemeMatch[1]}:`;
		if (!ALLOWED_PROTOCOLS.has(protocol)) {
			return "#";
		}

		// Ensure the sanitized URL itself starts cleanly with the allowed protocol
		const sanitizedLower = sanitized.toLowerCase();
		if (protocol === "http:" || protocol === "https:") {
			if (!sanitizedLower.startsWith(`${protocol}//`)) {
				return "#";
			}
			try {
				const parsed = new URL(sanitized);
				if (parsed.protocol !== protocol) {
					return "#";
				}
			} catch {
				return "#";
			}
		} else if (!sanitizedLower.startsWith(protocol)) {
			return "#";
		}
	}

	urlCache.set(url, sanitized);
	if (urlCache.size > MAX_CACHE_SIZE) {
		// Simple eviction: delete the oldest entry to prevent unbounded memory growth
		urlCache.delete(urlCache.keys().next().value);
	}
	return sanitized;
}
