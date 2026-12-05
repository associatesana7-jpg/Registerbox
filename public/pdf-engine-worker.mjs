import { configure, optimize, encrypt, decrypt, inspect, run } from './vendor/qpdf/index.js';
configure({ wasmUrl: new URL('./vendor/qpdf/qpdf.wasm', import.meta.url) });
self.onmessage = async ({ data }) => {
  try {
    const bytes = new Uint8Array(data.bytes);
    if (!bytes.length || bytes.length > 25_000_000) throw new Error('Choose a PDF up to 25 MB.');
    let result;
    if (data.operation === 'lossless') {
      result = await optimize(bytes, { password: data.options.password || undefined, objectStreams: 'generate', compressStreams: true, recompressFlate: true, removeUnreferenced: true });
      if (result.bytes.length >= bytes.length && !data.options.password) result.bytes = bytes;
    } else if (data.operation === 'unlock') result = await decrypt(bytes, data.options.password || '');
    else if (data.operation === 'protect') {
      let input = bytes;
      if (data.options.password) input = (await decrypt(bytes, data.options.password)).bytes;
      result = await encrypt(input, { userPassword: data.options.userPassword, ownerPassword: data.options.ownerPassword, permissions: data.options.permissions });
    } else if (data.operation === 'inspect') result = await inspect(bytes, data.options.password || undefined);
    else if (data.operation === 'check') {
      const checked = await run([...(data.options.password ? [`--password=${data.options.password}`] : []), '--check', 'input.pdf'], { 'input.pdf': bytes });
      result = { valid: checked.exitCode === 0 || checked.exitCode === 3, hasWarnings: checked.exitCode === 3 };
    } else throw new Error('Unsupported PDF operation.');
    if (result.bytes) self.postMessage({ bytes: result.bytes, hasWarnings: !!result.warnings?.length }, [result.bytes.buffer]);
    else self.postMessage({ result: { encrypted: result.encrypted, needsPassword: result.needsPassword, pdfVersion: result.pdfVersion, pageCount: result.pageCount, valid: result.valid, hasWarnings: result.hasWarnings } });
  } catch (error) {
    const code = error?.code || 'PDF_ERROR';
    self.postMessage({ error: code === 'WRONG_PASSWORD' ? 'The password is incorrect.' : code === 'WASM_ERROR' ? 'The PDF engine could not load. Check your connection and try again.' : 'This PDF could not be processed. Check the file, password and options.', code });
  }
};
