/**
 * A DOM position inside the message preview, as an offset in the field's text: what the browser
 * reports for a tap is relative to one node, and the preview splits the message around bold ones.
 * Line breaks are counted as a textarea holds them. A position outside the preview gives 0.
 */
export function caretOffset(preview: Node, node: Node, offset: number): number {
  if (!preview.contains(node)) return 0
  const end = node instanceof CharacterData ? node.length : node.childNodes.length
  const range = document.createRange()
  range.setStart(preview, 0)
  range.setEnd(node, Math.min(offset, end))
  return range.toString().replace(/\r\n?/g, '\n').length
}
