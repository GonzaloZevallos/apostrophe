/** The only builder of a wa.me URL. The phone and the text go nowhere but into the returned link. */
export function whatsappLink(phone: string | null, text: string): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (digits === '') return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}
