function normalizeUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("javascript:")) return null;
  if (trimmed.startsWith("#")) return null;

  try {
    return new URL(trimmed, document.baseURI).href;
  } catch {
    return null;
  }
}

function extractUrlsFromRoot(root: ParentNode): string[] {
  const values: string[] = [];

  root.querySelectorAll("[href]").forEach((el) => {
    const v = el.getAttribute("href");
    if (v) values.push(v);
  });

  root.querySelectorAll("[src]").forEach((el) => {
    const v = el.getAttribute("src");
    if (v) values.push(v);
  });

  if (root instanceof Element) {
    const href = root.getAttribute("href");
    const src = root.getAttribute("src");
    if (href) values.push(href);
    if (src) values.push(src);
  }

  return values
    .map(normalizeUrl)
    .filter((v): v is string => Boolean(v));
}

const knownUrls = new Set<string>();
let flushTimer: number | null = null;
const pendingAdded = new Set<string>();

function queueFlush() {
  if (flushTimer !== null) return;

  flushTimer = window.setTimeout(() => {
    flushTimer = null;

    if (pendingAdded.size === 0) {
      console.log("[content] No pending URLs to send");
      return;
    }

    const message: UrlUpdateMessage = {
      type: "URLS_UPDATE",
      urls: [...pendingAdded],
    };

    pendingAdded.clear();

    console.log("[content] Sending URLS_UPDATE:", message.urls);

    chrome.runtime.sendMessage(
      message,
      (response: { ok?: boolean } | undefined) => {
        if (chrome.runtime.lastError) {
          console.error(
            "[content] sendMessage error:",
            chrome.runtime.lastError.message
          );
          return;
        }

        console.log("[content] URLS_UPDATE sent successfully", response);
      }
    );
  }, 150);
}

function addUrls(urls: string[]) {
  let changed = false;

  for (const url of urls) {
    if (!knownUrls.has(url)) {
      knownUrls.add(url);
      pendingAdded.add(url);
      changed = true;
    }
  }

  if (changed) {
    console.log("[content] Added new URLs:", urls);
    queueFlush();
  } else {
    console.log("[content] No new URLs found in this batch");
  }
}

console.log("[content] Script loaded on:", location.href);

const initialUrls = extractUrlsFromRoot(document);
console.log("[content] Initial extracted URLs:", initialUrls);
addUrls(initialUrls);

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    if (mutation.type === "attributes") {
      const target = mutation.target;
      if (target instanceof Element) {
        addUrls(extractUrlsFromRoot(target));
      }
    }

    if (mutation.type === "childList") {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          addUrls(extractUrlsFromRoot(node));
        }
      });
    }
  }
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["href", "src"],
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (
    message &&
    typeof message === "object" &&
    "type" in message &&
    (message as ExtensionMessage).type === "GET_FRAME_URLS"
  ) {
    console.log("[content] GET_FRAME_URLS requested");
    sendResponse({ urls: [...knownUrls] });
  }
});