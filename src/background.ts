type FrameStore = Map<number, Set<string>>; // frameId -> urls
const tabStore = new Map<number, FrameStore>(); // tabId -> frame store

function getFrameSet(tabId: number, frameId: number): Set<string> {
  let frames = tabStore.get(tabId);
  if (!frames) {
    frames = new Map();
    tabStore.set(tabId, frames);
  }

  let urls = frames.get(frameId);
  if (!urls) {
    urls = new Set();
    frames.set(frameId, urls);
  }

  return urls;
}

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    if (
      message &&
      typeof message === "object" &&
      "type" in message &&
      (message as ExtensionMessage).type === "URLS_UPDATE"
    ) {
      const { urls } = message as UrlUpdateMessage;
      const tabId = sender.tab?.id;
      const frameId = sender.frameId ?? 0;

      if (tabId !== undefined) {
        const frameSet = getFrameSet(tabId, frameId);
        for (const url of urls) {
          frameSet.add(url);
        }
      }

      console.log(
        "[background] Received URLS_UPDATE",
        urls,
        "from tab",
        tabId,
        "frame",
        frameId
      );

      sendResponse({ ok: true });
      return;
    }

    if (
      message &&
      typeof message === "object" &&
      "type" in message &&
      (message as ExtensionMessage).type === "GET_TAB_URLS"
    ) {
      const { tabId } = message as GetTabUrlsMessage;

      if (tabId === undefined) {
        sendResponse({ urls: [] });
        return;
      }

      const frames = tabStore.get(tabId);
      if (!frames) {
        sendResponse({ urls: [] });
        return;
      }

      const merged = new Set<string>();
      for (const frameSet of frames.values()) {
        for (const url of frameSet) {
          merged.add(url);
        }
      }

      const urls = [...merged];

      console.log("[background] GET_TAB_URLS for tabId:", tabId);
      console.log("[background] Returning URLs:", urls);

      sendResponse({ urls });
      return;
    }
  }
);

// Optional cleanup when tab closes
chrome.tabs.onRemoved.addListener((tabId) => {
  tabStore.delete(tabId);
});