type UrlUpdateMessage = {
  type: "URLS_UPDATE";
  urls: string[];
};

type GetTabUrlsMessage = {
  type: "GET_TAB_URLS";
  tabId: number;
};

type GetFrameUrlsMessage = {
  type: "GET_FRAME_URLS";
};

type ExtensionMessage =
  | UrlUpdateMessage
  | GetTabUrlsMessage
  | GetFrameUrlsMessage;

type Scan = {
  id: number;
  urls: string[];
};