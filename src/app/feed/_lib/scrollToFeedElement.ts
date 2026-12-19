export function scrollToFeedElement(
  scrollContainer: HTMLElement,
  element: HTMLElement,
  offsetPx: number,
): void {
  const top =
    scrollContainer.scrollTop +
    element.getBoundingClientRect().top -
    scrollContainer.getBoundingClientRect().top -
    offsetPx;

  scrollContainer.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}
