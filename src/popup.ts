const button = document.getElementById("load") as HTMLButtonElement | null;
const output = document.getElementById("output") as HTMLPreElement | null;

function sortUrls(urls: string[]): string[] {
  return [...urls].sort((a, b) => a.localeCompare(b));
}

function buildTextDocument(urls: string[]): string {
  const lines: string[] = [];

  lines.push("Collected URLs");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Total: ${urls.length}`);
  lines.push("");

  for (const url of urls) {
    lines.push(url);
  }

  return lines.join("\n");
}

async function downloadTextFile(filename: string, content: string): Promise<void> {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);

  try {
    await chrome.downloads.download({
      url: objectUrl,
      filename,
      saveAs: true,
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

if (button && output) {
  button.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab.id) {
        output.textContent = "No active tab found.";
        return;
      }

      const response = await chrome.runtime.sendMessage({
        type: "GET_TAB_URLS",
        tabId: tab.id,
      }) as { urls?: string[] } | undefined;

      const urls = sortUrls(response?.urls ?? []);

      output.textContent = urls.length ? "Urls: " + urls.length : "No URLs found.";

      if (urls.length === 0) {
        return;
      }

      const content = buildTextDocument(urls);
      const hostname = tab.url ? new URL(tab.url).hostname.replace(/[^\w.-]/g, "_") : "urls";
      const filename = `sorted-urls.txt`;

      await downloadTextFile(filename, content);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      output.textContent = `Error: ${message}`;
    }
  });
}