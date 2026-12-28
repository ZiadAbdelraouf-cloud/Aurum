export async function extract(body: Buffer) {
  if (body.subarray(0, 5).toString() !== "%PDF-") throw Error();
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(body), {
    isEvalSupported: false,
  });
  try {
    if (
      pdf.numPages > 10 ||
      ((await pdf.getMetadata()).info as { EncryptFilterName?: string })
        .EncryptFilterName
    )
      throw Error();
    const { text } = await extractText(pdf, { mergePages: true });
    if (text.trim().length < 20 || text.length > 30000) throw Error();
    return text.trim();
  } finally {
    await pdf.destroy?.();
  }
}
