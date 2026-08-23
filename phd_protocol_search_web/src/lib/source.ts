export function sourceProtocolHref(sourceFile: string, sentence?: string): string {
  const safePath = sourceFile
    .split(/[\\/]+/)
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const baseHref = `./original_protocols/raw/${safePath}`;
  const excerpt = sentence?.replace(/\s+/g, " ").trim().slice(0, 180);
  return excerpt ? `${baseHref}#:~:text=${encodeURIComponent(excerpt)}` : baseHref;
}
