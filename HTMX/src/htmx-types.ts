/** The parts of htmx the playground uses. Event details: https://htmx.org/events/ */
export type Htmx = {
  onLoad(callback: (element: Element) => void): void;
  process(element: Element): void;
};

export type RequestDetail = {
  xhr: XMLHttpRequest;
  target: Element;
  elt: Element;
  requestConfig: {
    verb: string;
    elt: Element;
    headers: Record<string, string | null>;
    formData: FormData;
  };
  pathInfo: { requestPath: string; finalRequestPath: string };
};

export type SwapDetail = RequestDetail & { shouldSwap: boolean; swapOverride?: string };
