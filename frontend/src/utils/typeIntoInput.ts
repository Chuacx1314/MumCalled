/**
 * Ticket 39f2: Native input typing utility.
 * Types text into input and textarea elements character by character,
 * triggering React's synthetic onChange events by calling the native value setter.
 */

export interface TypeIntoInputOptions {
  charMs?: number;
  isAborted?: () => boolean;
}

/**
 * Sets the value of an input or textarea element using the native prototype
 * descriptor to bypass React's tracked value interception.
 */
export function setNativeInputValue(
  element: HTMLElement,
  value: string
): void {
  const win = element.ownerDocument?.defaultView || window;
  const isTextArea =
    element.tagName === "TEXTAREA" ||
    (typeof win.HTMLTextAreaElement === "function" && element instanceof win.HTMLTextAreaElement);
  const isInput =
    element.tagName === "INPUT" ||
    (typeof win.HTMLInputElement === "function" && element instanceof win.HTMLInputElement);

  if (!isTextArea && !isInput) {
    if ("value" in element) {
      (element as HTMLInputElement).value = value;
    } else {
      element.textContent = value;
    }
    return;
  }

  const prototype = isTextArea
    ? win.HTMLTextAreaElement?.prototype ||
      (typeof HTMLTextAreaElement !== "undefined" ? HTMLTextAreaElement.prototype : undefined)
    : win.HTMLInputElement?.prototype ||
      (typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : undefined);

  const descriptor = prototype
    ? Object.getOwnPropertyDescriptor(prototype, "value")
    : undefined;
  if (descriptor?.set) {
    descriptor.set.call(element, value);
  } else {
    (element as HTMLInputElement).value = value;
  }
}

/**
 * Dispatches a bubbling 'input' event from an element so React
 * controlled inputs process the change.
 */
export function dispatchInputEvent(element: HTMLElement): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Simulates typing text into an input or textarea element.
 * Focuses the element, clears the field, then types each character
 * every charMs using the native value setter and bubbling 'input' events.
 */
export async function typeIntoInput(
  element: HTMLElement,
  text: string,
  options?: TypeIntoInputOptions
): Promise<void> {
  const charMs = options?.charMs ?? 70;
  const isAborted = options?.isAborted ?? (() => false);

  if (isAborted()) return;

  const win = element.ownerDocument?.defaultView || window;
  const isDirectInput =
    element.tagName === "INPUT" ||
    element.tagName === "TEXTAREA" ||
    (typeof win.HTMLInputElement === "function" && element instanceof win.HTMLInputElement) ||
    (typeof win.HTMLTextAreaElement === "function" && element instanceof win.HTMLTextAreaElement);

  const target = isDirectInput
    ? element
    : element.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");

  if (!target) return;

  if (typeof (target as HTMLElement).focus === "function") {
    (target as HTMLElement).focus();
  }

  // Clear the field first
  setNativeInputValue(target, "");
  dispatchInputEvent(target);

  const textToType = String(text ?? "");
  let currentText = "";

  for (const char of textToType) {
    if (isAborted()) return;
    if (
      target.isConnected === false &&
      target.ownerDocument &&
      !target.ownerDocument.contains(target)
    ) {
      return;
    }
    if (charMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, charMs));
      if (isAborted()) return;
    }
    currentText += char;
    setNativeInputValue(target, currentText);
    dispatchInputEvent(target);
  }
}
