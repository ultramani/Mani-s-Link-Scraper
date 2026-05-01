const clearButton = document.getElementById("clear") as HTMLButtonElement | null;
const button = document.getElementById("load") as HTMLButtonElement | null;
const youtubeButton = document.getElementById("loadYoutube") as HTMLButtonElement | null;
const output = document.getElementById("output") as HTMLPreElement | null;


function sortUrls(urls: string[]): string[] {
  return [...urls].sort((a, b) => a.localeCompare(b));
}

function buildTextDocument(urls: string[]): string {
  return urls.join("\n");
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

async function getScans(): Promise<Scan[]> {
  const data = await chrome.storage.local.get("scans") as { scans?: Scan[] };
  return data.scans ?? [];
}

async function saveScans(scans: Scan[]): Promise<void> {
  await chrome.storage.local.set({ scans });
}

function renderScans(scans: Scan[]): void {
  if (!output) return;

  output.classList.remove("empty");
  output.innerHTML = "";

  for (const scan of scans) {
    const row = document.createElement("div");
    row.classList.add("scan-row");

    const text = document.createElement("span");
    text.textContent = `Scan ${scan.id} - Urls found ${scan.urls.length} `;

    const downloadButton = document.createElement("button");
    downloadButton.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24">
        <path 
          d="M12 3 v12 l-4-4 m4 4 l4-4 M5 21 h14"
          stroke="#39FF14"
          stroke-width="4"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    `;
    downloadButton.title = `Download Scan ${scan.id}`;


    downloadButton.addEventListener("click", async () => {
      const content = buildTextDocument(scan.urls);
      await downloadTextFile(`sorted-urls-scan-${scan.id}.txt`, content);
    });

    row.appendChild(text);
    row.appendChild(downloadButton);
    output.appendChild(row);
  }
}

async function loadScans(): Promise<void> {
  const scans = await getScans();

  if (!output) return;

  if (scans.length === 0) {
    output.classList.add("empty");
    output.textContent = "Click the button to start the Scan";
    return;
  }

  renderScans(scans);
}


if (clearButton && output) {
  clearButton.addEventListener("click", async () => {
    await chrome.storage.local.set({ scans: [] });
    loadScans();
  });
}

if (youtubeButton && output) {
  youtubeButton.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab.id) return;

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const urls = new Set<string>();
          const isYoutubeVideo = (url: string) =>
            url.includes("youtube.com/watch") ||
            url.includes("youtu.be/") ||
            url.includes("youtube.com/shorts/");
          // 1. <a> links
          document.querySelectorAll("a").forEach((a) => {
            const href = (a as HTMLAnchorElement).href;
            if (href && href.startsWith("http") && isYoutubeVideo(href)) {
              urls.add((href));
            }
          });

          // 2. Attributes (img, video, lazy load, etc.)
          document.querySelectorAll("[src], [data-src], [href]").forEach((el) => {
            ["src", "data-src", "href"].forEach((attr) => {
              const value = el.getAttribute(attr);
              if (value && value.startsWith("http") && isYoutubeVideo(value)) {
                urls.add((value));
              }
            });
          });

          // 3. Regex scan (hidden / inline URLs)
          const regex = /https?:\/\/[^\s"'<>]+?(?=&quot;|["'<>}\]\),\s]|$)/g;
          const html = document.documentElement.innerHTML;

          const matches = html.match(regex);
          if (matches) {
            matches.forEach((url) => {
              if (url.startsWith("http") && isYoutubeVideo(url)) {
                urls.add((url));
              }
            });
          }

          return Array.from(urls);
        },
      });

      const rawUrls = results[0].result as string[];
      const urls = sortUrls([...new Set(rawUrls)]);

      const scans = await getScans();

      const newScan: Scan = {
        id: scans.length + 1,
        urls,
      };

      const updatedScans = [...scans, newScan];

      await saveScans(updatedScans);
      renderScans(updatedScans);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      output.textContent = `Error: ${message}`;
    }
  });
}

if (button && output) {
  loadScans();

  button.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!tab.id) return;

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const urls = new Set<string>();

          // 1. <a> links
          document.querySelectorAll("a").forEach((a) => {
            const href = (a as HTMLAnchorElement).href;
            if (href && href.startsWith("http")) {
              urls.add(href);
            }
          });

          // 2. Attributes (img, video, lazy load, etc.)
          document.querySelectorAll("[src], [data-src], [href]").forEach((el) => {
            ["src", "data-src", "href"].forEach((attr) => {
              const value = el.getAttribute(attr);
              if (value && value.startsWith("http")) {
                urls.add(value);
              }
            });
          });

          // 3. Regex scan (hidden / inline URLs)
          const regex = /https?:\/\/[^\s"'<>]+/g;
          const html = document.documentElement.innerHTML;

          const matches = html.match(regex);
          if (matches) {
            matches.forEach((url) => {
              if (url.startsWith("http")) {
                urls.add(url);
              }
            });
          }

          return Array.from(urls);
        },
      });

      const rawUrls = results[0].result as string[];
      const urls = sortUrls([...new Set(rawUrls)]);

      const scans = await getScans();

      const newScan: Scan = {
        id: scans.length + 1,
        urls,
      };

      const updatedScans = [...scans, newScan];

      await saveScans(updatedScans);
      renderScans(updatedScans);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      output.textContent = `Error: ${message}`;
    }
  });
}